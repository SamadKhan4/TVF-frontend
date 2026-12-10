import { Bookmark, House, LayoutDashboard, LibraryBig, Search, UserRound } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { Brand } from '../ui/ui.jsx'
import { useUser } from '../../app/context.js'

const navigation = [
  ['/app', 'Home', House], ['/app/weddings', 'My Weddings', LibraryBig], ['/app/my-list', 'My List', Bookmark],
]
export default function ViewerLayout() {
  const user = useUser()
  return <div className="cinema-shell">
    <a className="button button-primary skip-link" href="#viewer-main">Skip to content</a>
    <header className="cinema-nav"><Brand to="/app" />
      <nav className="cinema-links" aria-label="Viewer navigation">
        {navigation.map(([to, title]) => <NavLink key={to} to={to} end={to === '/app'}>{title}</NavLink>)}
      </nav>
      <div className="cinema-actions">
        {user?.role === 'studio' && <NavLink className="icon-button" to="/studio" aria-label="Studio workspace"><LayoutDashboard size={19} /></NavLink>}
        <NavLink className="icon-button" to="/app/search" aria-label="Search films"><Search size={20} /></NavLink>
        <NavLink className="icon-button" to="/app/profile" aria-label="Open profile"><span className="avatar">{user?.name.split(' ').slice(0, 2).map((name) => name[0]).join('')}</span></NavLink>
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
