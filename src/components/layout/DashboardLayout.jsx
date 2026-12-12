import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ChevronRight, DoorOpen, Film, Menu, X } from 'lucide-react'
import { Brand, Button, SearchInput } from '../ui/ui.jsx'
import { useFeedback, useUser } from '../../app/context.js'
import { queryPath } from '../../services/api.js'
import { demoMode } from '../../app/runtime.js'

export default function DashboardLayout({ area, items }) {
  const admin = area === 'admin'
  const base = `/${area}`
  const user = useUser()
  const navigate = useNavigate()
  const location = useLocation()
  const { mutate } = useFeedback()
  const [collapsed, setCollapsed] = useState(false)
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const drawerToggle = useRef(null)
  const drawerClose = useRef(null)
  const profileMenu = useRef(null)
  const heading = items.find(([path]) => path && location.pathname.startsWith(base + '/' + path))?.[1] || 'Overview'

  useEffect(() => {
    if (!open) return
    drawerClose.current?.focus()
    const escape = (event) => {
      if (event.key === 'Escape') { setOpen(false); drawerToggle.current?.focus() }
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [open])

  const toggle = () => {
    if (matchMedia('(max-width: 850px)').matches) setOpen(!open)
    else setCollapsed(!collapsed)
  }
  const close = () => { setOpen(false); drawerToggle.current?.focus() }
  const signOut = async () => {
    if (await mutate('/auth/logout', { method: 'POST' }, '')) navigate('/login', { replace: true })
  }
  return <div className={`dashboard ${collapsed ? 'collapsed' : ''}`}>
    <a className="button button-primary skip-link" href="#dashboard-main">Skip to content</a>
    {open && <div className="dash-overlay" onClick={close} aria-hidden="true" />}
    <aside className={`dash-sidebar ${open ? 'open' : ''}`} id="dashboard-navigation">
      <Brand to={base} />
      <button ref={drawerClose} className="icon-button dash-mobile-close" aria-label="Close navigation" onClick={close}><X size={19} /></button>
      <nav aria-label={admin ? 'Admin navigation' : 'Studio navigation'}>
        <p className="eyebrow">{admin ? 'Platform admin' : 'Studio workspace'}</p>
        {items.map(([path, title, Icon]) =>
          <NavLink className="dash-link" key={path} to={path ? `${base}/${path}` : base} end={!path} title={title} aria-label={title} onClick={() => setOpen(false)}><Icon size={18} /><span className="dash-label">{title}</span></NavLink>,
        )}
      </nav>
      <div className="side-end">{!admin && <Link className="dash-link" to="/app" aria-label="Open cinema"><Film size={18} /><span className="dash-label">Open cinema</span></Link>}</div>
    </aside>
    <div className="min-w-0">
      <header className="dash-top">
        <button ref={drawerToggle} type="button" className="icon-button" aria-label="Toggle navigation" aria-controls="dashboard-navigation" onClick={toggle}><Menu size={21} /></button>
        <nav aria-label="Breadcrumb"><Link to={base}>{admin ? 'Admin' : 'Studio'}</Link><ChevronRight size={14} /><span aria-current="page">{heading}</span></nav>
        <form onSubmit={(event) => { event.preventDefault(); navigate(queryPath(admin ? '/admin/studios' : '/studio/weddings', { q })) }}>
          <SearchInput value={q} onChange={setQ} title={admin ? 'Search studios' : 'Search studio weddings'} placeholder={admin ? 'Search studios and press Enter' : 'Search weddings and press Enter'} />
        </form>
        <details ref={profileMenu}><summary className="icon-button" aria-label="Account menu"><span className="avatar">{user.name.split(' ').slice(0, 2).map((part) => part[0]).join('')}</span></summary>
          <div className="dash-menu"><Button to={base + '/settings'} variant="quiet" onClick={() => { profileMenu.current.open = false }}>Settings</Button>{demoMode && <Button to="/login" variant="quiet">Switch demo role</Button>}<Button variant="quiet" onClick={signOut}><DoorOpen size={16} />Sign out</Button></div>
        </details>
      </header>
      <main className="dash-content" id="dashboard-main"><Outlet /></main>
    </div>
  </div>
}
