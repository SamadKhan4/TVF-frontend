import { useEffect, useRef, useState } from 'react'
import { Bell, Bookmark, ChevronDown, Clock3, House, LayoutDashboard, LibraryBig, LogOut, Search, UserRound, X } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Brand } from '../ui/ui.jsx'
import { useFeedback, useUser } from '../../app/context.js'
import { useResource } from '../../hooks/useResource.js'
import { queryPath } from '../../services/api.js'
import { artSource } from '../../utils/artwork.js'
import '../../styles/viewer.css'

const navigation = [
  ['/app', 'Home', House], ['/app/weddings', 'My Weddings', LibraryBig], ['/app/my-list', 'My List', Bookmark],
]
const desktopNavigation = [
  ...navigation.slice(0, 2), ['/app/highlights', 'Highlights'], ['/app/shorts', 'Shorts'], navigation[2],
]

function ViewerUpdates({ close }) {
  const library = useResource('/library')
  const recent = (library.data?.videos || []).filter((film) => film.status === 'ready' && film.published)
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt)).slice(0, 4)
  return <section id="viewer-updates" className="viewer-popover viewer-updates" aria-label="Recent catalog updates">
    <h2>Recently added</h2>
    {recent.map((film) => <Link key={film.id} to={`/app/watch/${film.id}`} className="viewer-popover-link" onClick={close}>
      <img loading="lazy" src={artSource(film.thumbnail)} alt="" /><span><strong>{film.title}</strong><small>{film.coupleNames}</small></span>
    </Link>)}
    {!recent.length && <p role="status">{library.loading ? 'Loading films…' : library.error ? 'Films couldn’t load.' : 'No new films to show.'}</p>}
  </section>
}

export default function ViewerLayout() {
  const user = useUser()
  const { mutate } = useFeedback()
  const navigate = useNavigate()
  const location = useLocation()
  const [panel, setPanel] = useState(null)
  const [query, setQuery] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const controls = useRef(null)
  const trigger = useRef(null)
  const searchToggle = useRef(null)
  const searchInput = useRef(null)
  const initials = user?.name.split(' ').slice(0, 2).map((name) => name[0]).join('')
  const openPanel = panel && panel.locationKey === location.key ? panel.name : null

  useEffect(() => {
    if (!openPanel) return
    if (openPanel === 'search') searchInput.current?.focus()
    const dismiss = (event) => {
      if (!controls.current?.contains(event.target)) setPanel(null)
    }
    const escape = (event) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setPanel(null)
      requestAnimationFrame(() => (openPanel === 'search' ? searchToggle.current : trigger.current)?.focus())
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [openPanel])

  function toggle(name, event) {
    trigger.current = event.currentTarget
    if (name === 'search' && openPanel !== name && location.pathname === '/app/search') {
      setQuery(new URLSearchParams(location.search).get('q') || '')
    }
    setPanel(openPanel === name ? null : { name, locationKey: location.key })
  }

  function search(event) {
    event.preventDefault()
    setPanel(null)
    navigate(queryPath('/app/search', { q: query.trim() }))
  }

  async function signOut() {
    setSigningOut(true)
    const result = await mutate('/auth/logout', { method: 'POST' }, '')
    if (result) navigate('/login', { replace: true })
    else setSigningOut(false)
  }

  return <div className="cinema-shell viewer-shell">
    <a className="button button-primary skip-link" href="#viewer-main">Skip to content</a>
    <header className="cinema-nav viewer-nav"><Brand to="/app" />
      <nav className="cinema-links" aria-label="Viewer navigation">
        {desktopNavigation.map(([to, title]) => <NavLink key={to} to={to} end={to === '/app'}>{title}</NavLink>)}
      </nav>
      <div className="cinema-actions viewer-controls" ref={controls}>
        <div className="viewer-search">
          {openPanel === 'search' ? <form id="viewer-header-search" className="viewer-search-form" role="search" aria-label="Search TVF" onSubmit={search}>
            <button className="icon-button" type="submit" aria-label="Submit search"><Search size={19} /></button>
            <input ref={searchInput} value={query} onChange={(event) => setQuery(event.target.value)} type="search" aria-label="Search titles and couples" placeholder="Titles, couples, events" />
            <button className="icon-button" type="button" aria-label="Close search" onClick={() => { setPanel(null); requestAnimationFrame(() => searchToggle.current?.focus()) }}><X size={17} /></button>
          </form> : <button className="icon-button" ref={searchToggle} type="button" aria-label="Search films" aria-expanded="false" onClick={(event) => toggle('search', event)}><Search size={21} /></button>}
        </div>
        <div className="viewer-popover-anchor">
          <button className="icon-button" type="button" aria-label="Catalog updates" aria-expanded={openPanel === 'updates'} aria-controls="viewer-updates" onClick={(event) => toggle('updates', event)}><Bell size={20} /></button>
          {openPanel === 'updates' && <ViewerUpdates close={() => setPanel(null)} />}
        </div>
        <div className="viewer-popover-anchor">
          <button className="viewer-profile-trigger" type="button" aria-label="Open profile" aria-expanded={openPanel === 'profile'} aria-controls="viewer-profile-menu" onClick={(event) => toggle('profile', event)}><span className="avatar">{initials}</span><ChevronDown size={15} /></button>
          {openPanel === 'profile' && <section id="viewer-profile-menu" className="viewer-popover viewer-profile-menu" aria-label="Profile options">
            <div className="viewer-profile-summary"><span className="avatar">{initials}</span><span><strong>{user?.name}</strong><small>{user?.role === 'studio' ? 'Studio account' : 'Viewer account'}</small></span></div>
            <Link className="viewer-popover-link" to="/app/profile" onClick={() => setPanel(null)}><UserRound size={19} />Profile settings</Link>
            <Link className="viewer-popover-link" to="/app/history" onClick={() => setPanel(null)}><Clock3 size={19} />Watch history</Link>
            <Link className="viewer-popover-link" to="/app/my-list" onClick={() => setPanel(null)}><Bookmark size={19} />My List</Link>
            {user?.role === 'studio' && <Link className="viewer-popover-link" to="/studio" onClick={() => setPanel(null)}><LayoutDashboard size={19} />Studio workspace</Link>}
            <button className="viewer-popover-link viewer-signout" type="button" disabled={signingOut} onClick={signOut}><LogOut size={19} />Sign out of TVF</button>
          </section>}
        </div>
      </div>
    </header>
    <main id="viewer-main" className="viewer-main"><Outlet /></main>
    <nav className="viewer-bottom" aria-label="Mobile viewer navigation">
      {[...navigation, ['/app/search', 'Search', Search], ['/app/profile', 'Profile', UserRound]].map(([to, title, Icon]) =>
        <NavLink key={to} to={to} end={to === '/app'}><Icon size={17} />{title === 'My Weddings' ? 'Weddings' : title}</NavLink>,
      )}
    </nav>
  </div>
}
