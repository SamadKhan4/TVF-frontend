import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronLeft, LoaderCircle, Play } from 'lucide-react'
import { Button, Empty, Resource, Select } from '../../components/ui/ui.jsx'
import { FilmCard, MediaRow } from '../../components/media/media.jsx'
import { useResource } from '../../hooks/useResource.js'
import { request } from '../../services/api.js'
import { artSource } from '../../utils/artwork.js'

function Player({ film, grant }) {
  const video = useRef(null)
  const resume = useRef(grant.resumeAtSeconds / Math.max(1, grant.durationSeconds) * grant.demoDurationSeconds)
  const lastSaved = useRef(0)
  const hasPlayed = useRef(false)
  const position = useRef(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [quality, setQuality] = useState('360')
  const [attempt, setAttempt] = useState(0)
  const portrait = grant.orientation === 'portrait'

  const save = useCallback((force = false) => {
    if (!hasPlayed.current || position.current === null) return
    const now = Date.now()
    if (!force && now - lastSaved.current < 15000) return
    lastSaved.current = now
    request(`/history/${film.id}`, {
      method: 'PUT', body: { lastPositionSeconds: position.current },
    }).catch(() => {})
  }, [film.id])
  useEffect(() => {
    const leave = () => save(true)
    window.addEventListener('pagehide', leave)
    return () => { window.removeEventListener('pagehide', leave); leave() }
  }, [save])

  const updatePosition = (event, force = false) => {
    const { currentTime, duration } = event.currentTarget
    if (!Number.isFinite(duration) || duration <= 0) return
    position.current = Math.round(currentTime / duration * grant.durationSeconds)
    save(force)
  }
  const changeQuality = (value) => {
    resume.current = video.current?.currentTime || 0
    setError(false)
    setLoading(true)
    setQuality(value)
  }
  const keyboard = (event) => {
    if (event.target !== event.currentTarget || !video.current) return
    const player = video.current
    switch (event.key.toLowerCase()) {
      case ' ':
      case 'k': if (player.paused) player.play().catch(() => {}); else player.pause(); break
      case 'arrowleft': player.currentTime = Math.max(0, player.currentTime - 5); break
      case 'arrowright': player.currentTime = Math.min(player.duration || 0, player.currentTime + 5); break
      case 'm': player.muted = !player.muted; break
      case 'f': if (document.fullscreenElement) document.exitFullscreen?.(); else player.requestFullscreen?.(); break
      default: return
    }
    event.preventDefault()
  }
  return <section className="player-shell" aria-label="Demo video player" tabIndex={0} onKeyDown={keyboard}>
    {error ? <Empty title="The demo reel couldn’t load" message="Try loading the video again."><Button onClick={() => { setError(false); setLoading(true); setAttempt(attempt + 1) }}>Retry playback</Button></Empty> :
      <div className={`player-frame ${portrait ? 'player-frame-portrait' : ''} ${loading ? 'loader' : ''}`}>
        <video key={`${quality}-${attempt}`} ref={video} controls preload="metadata" playsInline poster={artSource(film.thumbnail)}
          src={quality === '360' ? grant.playbackUrl : grant.lowResolutionUrl}
          onLoadedMetadata={(event) => {
            const element = event.currentTarget
            element.currentTime = Math.min(resume.current, Math.max(0, element.duration - .2))
            setLoading(false)
          }}
          onWaiting={() => setLoading(true)} onCanPlay={() => setLoading(false)}
          onPlay={() => { hasPlayed.current = true }}
          onTimeUpdate={updatePosition} onPause={(event) => updatePosition(event, true)}
          onSeeked={(event) => updatePosition(event, true)}
          onEnded={(event) => updatePosition(event, true)} onError={() => { setLoading(false); setError(true) }}>
          <track kind="captions" label="English" srcLang="en" src="/media/reel-en.vtt" />
        </video>
        {loading && <div className="player-center" role="status" aria-label="Loading demo reel"><LoaderCircle className="spinner" size={31} /></div>}
      </div>}
    <div className="player-tools"><span>{grant.demoDurationSeconds}-second silent demo reel{grant.durationSeconds !== grant.demoDurationSeconds && ' · watch position is simulated for the full cut'}</span><Select aria-label="Demo playback quality" options={[[ '360', portrait ? '360 × 640' : '360p demo' ], [ '240', portrait ? '240 × 426' : '240p demo' ]]} value={quality} onChange={(event) => changeQuality(event.target.value)} /></div>
  </section>
}

function BunnyPlayer({ film, grant, retry }) {
  const frame = useRef(null)
  const [failed, setFailed] = useState(false)
  const url = new URL(grant.playbackUrl)
  if (grant.resumeAtSeconds > 0) url.searchParams.set('t', String(grant.resumeAtSeconds))
  const origin = url.origin

  useEffect(() => {
    const player = frame.current?.contentWindow
    let position = 0
    let saved = 0
    const timeout = setTimeout(() => setFailed(true), 30000)
    const save = () => {
      if (position <= 0) return
      saved = Date.now()
      request(`/history/${film.id}`, { method: 'PUT', body: { lastPositionSeconds: position } }).catch(() => {})
    }
    // Subscribe using the Player.js message protocol and only accept events from this embed.
    function receive(event) {
      if (event.origin !== origin || event.source !== player) return
      let message = event.data
      if (typeof message === 'string') {
        try { message = JSON.parse(message) } catch { return }
      }
      if (message?.context !== 'player.js') return
      if (message.event === 'ready') {
        clearTimeout(timeout)
        for (const value of ['timeupdate', 'pause', 'ended', 'error']) {
          player.postMessage(JSON.stringify({
            context: 'player.js', version: '0.0.11', method: 'addEventListener', value, listener: film.id,
          }), origin)
        }
      } else if (message.event === 'timeupdate' && Number.isFinite(message.value?.seconds)) {
        position = Math.round(message.value.seconds)
        if (Date.now() - saved > 15000) save()
      } else if (message.event === 'pause') save()
      else if (message.event === 'ended') {
        position = grant.durationSeconds
        save()
      } else if (message.event === 'error') setFailed(true)
    }
    window.addEventListener('message', receive)
    window.addEventListener('pagehide', save)
    return () => {
      clearTimeout(timeout)
      window.removeEventListener('message', receive)
      window.removeEventListener('pagehide', save)
      save()
    }
  }, [film.id, grant.durationSeconds, origin])

  return <section className="player-shell" aria-label="Wedding film player">
    {failed ? <Empty title="This film couldn’t load"><Button onClick={retry}>Retry playback</Button></Empty> :
      <div className={`player-frame ${film.category === 'Shorts' ? 'player-frame-portrait' : ''}`}>
        <iframe ref={frame} title={film.title} src={url.href} className="block h-full w-full border-0"
          referrerPolicy="origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
      </div>}
  </section>
}

export default function Watch() {
  const { videoId } = useParams()
  const grant = useResource(`/videos/${videoId}/play`, { live: false })
  const library = useResource('/library')
  return <div className="player-area"><Resource result={library}>{({ videos, watchlist }) => {
    const film = videos.find((item) => item.id === videoId)
    if (!film) return <Empty title="Film unavailable" message="The film has moved or your access has changed."><Button to="/app/weddings">Browse weddings</Button></Empty>
    const related = videos.filter((item) => item.id !== film.id && item.weddingId === film.weddingId && item.status === 'ready')
    const next = related.find((item) => item.sortOrder > film.sortOrder)
    return <>
      <Link className="button button-quiet mb-3" to={`/app/weddings/${film.weddingId}`}><ChevronLeft size={17} />Back to collection</Link>
      <Resource result={grant}>{(access) => {
        if (access.mode === 'bunny') return <BunnyPlayer key={film.id} film={film} grant={access} retry={grant.retry} />
        if (access.mode === 'demo') return <Player key={film.id} film={film} grant={access} />
        return <div className="player-shell"><Empty title="Playback setup is in progress" message="This film will be playable once the streaming provider is connected." /></div>
      }}</Resource>
      <div className="player-info flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">{film.coupleNames} · {film.category}</p><h1>{film.title}</h1><p className="muted">{film.description}</p></div>
        {next && <Button to={`/app/watch/${next.id}`} variant="secondary"><Play size={16} />Next film</Button>}
      </div>
      {related.length > 0 && <MediaRow title="More from this wedding">{related.map((item) => <FilmCard key={item.id} film={item} saved={watchlist.some((row) => row.videoId === item.id)} />)}</MediaRow>}
    </>
  }}</Resource></div>
}
