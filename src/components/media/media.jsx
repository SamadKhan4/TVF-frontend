import { Children, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, Check, ChevronLeft, ChevronRight, Film, Info, MapPin, Play, ShieldCheck } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { Button } from '../ui/ui.jsx'
import { useFeedback, useUser } from '../../app/context.js'
import { date, duration } from '../../utils/format.js'
import { artSource } from '../../utils/artwork.js'

export function Hero({ wedding, film, picks, selected, select, compact = false }) {
  const reduceMotion = useReducedMotion()
  const [first, ...rest] = wedding.coupleNames.split(' & ')
  return <section className={`cinema-hero ${compact ? 'compact' : 'viewer-feature'}`} aria-label={compact ? 'Wedding collection' : 'Featured wedding'}>
    <motion.img key={wedding.id} initial={reduceMotion ? false : { opacity: .35 }} animate={{ opacity: 1 }} transition={{ duration: .26 }} className="hero-background" src={artSource(wedding.cover)} alt="" fetchPriority="high" />
    <div className="hero-content">
      <p className="eyebrow flex items-center gap-3">{compact ? <ShieldCheck size={15} /> : <Film size={15} />}{compact ? 'Private collection' : 'Featured wedding'}</p>
      <h1>{rest.length ? <><span>{first}</span><em>&amp; {rest.join(' & ')}</em></> : wedding.coupleNames}</h1>
      <p className="hero-caption">{wedding.title}</p>
      <div className="hero-meta">{wedding.location && <span><MapPin size={13} />{wedding.location}</span>}<span>{date(wedding.eventDate)}</span><span>{wedding.filmCount} films</span></div>
      {compact && wedding.description && <p className="hero-description">{wedding.description}</p>}
      <div className="hero-actions">
        {film && <Button to={`/app/watch/${film.id}`}><Play size={17} fill="currentColor" />{compact ? `Play ${film.category.toLowerCase()}` : 'Play trailer'}</Button>}
        {!compact && <Button to={`/app/weddings/${wedding.id}`} variant="secondary"><Info size={17} />View collection</Button>}
      </div>
    </div>
    {picks?.length > 1 && <div className="hero-picks" aria-label="Featured collections">{picks.map((pick, index) =>
      <button key={pick.id} type="button" aria-label={`Feature ${pick.coupleNames}`} aria-pressed={index === selected} onClick={() => select(index)}><img src={artSource(pick.cover)} alt="" /></button>,
    )}</div>}
  </section>
}

export function SaveButton({ film, saved }) {
  const [busy, setBusy] = useState(false)
  const { mutate } = useFeedback()
  const toggle = async () => {
    setBusy(true)
    try {
      await mutate(saved ? `/watchlist/${film.id}` : '/watchlist', saved ? { method: 'DELETE' } : { method: 'POST', body: { videoId: film.id } }, saved ? 'Removed from My List.' : 'Saved to My List.')
    } finally { setBusy(false) }
  }
  return <button type="button" className="icon-button card-save" aria-label={`${saved ? 'Remove' : 'Save'} ${film.title} ${saved ? 'from' : 'to'} My List`} aria-pressed={saved} disabled={busy} onClick={toggle}>
    {saved ? <Check size={17} /> : <Bookmark size={16} />}
  </button>
}
export function FilmCard({ film, history, saved, portrait = false }) {
  const user = useUser()
  const progress = history && user?.showProgress ? Math.min(100, history.lastPositionSeconds / (history.durationSeconds || 1) * 100) : 0
  return <article className="media-card">
    <Link className="card-link" to={`/app/watch/${film.id}`}>
      <span className={`card-art${portrait ? ' card-art-portrait' : ''}`}><img loading="lazy" src={artSource(film.thumbnail)} alt="" /><span className="card-play"><Play size={15} fill="currentColor" /></span>
        <span className="card-duration">{duration(film.durationSeconds)}</span>
        {progress > 0 && <span role="progressbar" aria-label={`Watch progress for ${film.title}`} aria-valuenow={Math.round(progress)} className="card-progress"><span style={{ width: `${progress}%` }} /></span>}
      </span>
      <span className="card-details"><span className="card-title">{film.title}</span><span className="card-meta">{film.category} · {film.coupleNames} {film.status !== 'ready' ? '· Preparing' : ''}</span></span>
    </Link>
    {film.status === 'ready' && <SaveButton film={film} saved={Boolean(saved)} />}
  </article>
}
export function WeddingCard({ wedding }) {
  return <article className="media-card"><Link className="card-link" to={`/app/weddings/${wedding.id}`}>
    <span className="card-art"><img loading="lazy" src={artSource(wedding.cover)} alt="" /><span className="card-duration">{wedding.filmCount} films</span></span>
    <span className="card-details"><span className="card-title">{wedding.coupleNames}</span><span className="card-meta">{date(wedding.eventDate)}{wedding.location ? ` · ${wedding.location}` : ''}</span></span>
  </Link></article>
}
export function MediaRow({ title, description, children, portrait = false, browseTo }) {
  const row = useRef(null)
  const reduced = useReducedMotion()
  const [sides, setSides] = useState({ left: false, right: false })
  const cardCount = Children.count(children)
  useEffect(() => {
    const element = row.current
    const update = () => setSides({ left: element.scrollLeft > 2, right: element.scrollLeft + element.clientWidth < element.scrollWidth - 2 })
    const resize = new ResizeObserver(update)
    resize.observe(element)
    element.addEventListener('scroll', update, { passive: true })
    update()
    return () => { resize.disconnect(); element.removeEventListener('scroll', update) }
  }, [cardCount])
  const scroll = (direction) => row.current?.scrollBy({ left: direction * row.current.clientWidth * .75, behavior: reduced ? 'auto' : 'smooth' })
  return <section className="media-section" aria-label={title}>
    <header className="media-heading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div><div className="row-actions">
      {browseTo && <Link className="row-browse" to={browseTo} aria-label={`Browse all ${title}`}>View all<ChevronRight size={16} /></Link>}
      {(sides.left || sides.right) && <div className="row-buttons">
      <button className="icon-button" type="button" aria-label={`Scroll ${title} left`} disabled={!sides.left} onClick={() => scroll(-1)}><ChevronLeft size={19} /></button>
      <button className="icon-button" type="button" aria-label={`Scroll ${title} right`} disabled={!sides.right} onClick={() => scroll(1)}><ChevronRight size={19} /></button>
      </div>}
    </div></header>
    <div className={`media-row${portrait ? ' media-row-portrait' : ''}`} ref={row}>{children}</div>
  </section>
}
export function FilmGrid({ films, library, portrait = false }) {
  return <div className={`media-grid${portrait ? ' media-grid-portrait' : ''}`}>{films.map((film) => <FilmCard key={film.id} film={film} portrait={portrait} history={library?.history.find((entry) => entry.videoId === film.id)} saved={library?.watchlist.some((entry) => entry.videoId === film.id)} />)}</div>
}
