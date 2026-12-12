import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import FeedbackProvider from './FeedbackProvider.jsx'
import { useUser } from './context.js'
import { Loading } from '../components/ui/ui.jsx'
import { initializeSession } from '../services/api.js'
import { demoMode } from './runtime.js'
import '../styles/cinema.css'
import '../styles/dashboard.css'

const Public = lazy(() => import('../pages/public/PublicRoutes.jsx'))
const Viewer = lazy(() => import('../pages/viewer/ViewerRoutes.jsx'))
const Studio = lazy(() => import('../pages/studio/StudioRoutes.jsx'))
const Admin = lazy(() => import('../pages/admin/AdminRoutes.jsx'))

function Guard({ roles, children }) {
  const user = useUser()
  const location = useLocation()
  if (!user) return <Navigate replace to="/login" state={{ from: location.pathname + location.search }} />
  return roles.includes(user.role) ? children : <Navigate replace to="/403" />
}

function ScrollReset() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

export default function App() {
  const [ready, setReady] = useState(demoMode)
  useEffect(() => {
    if (demoMode) return
    let mounted = true
    const finish = () => { if (mounted) setReady(true) }
    Promise.resolve(initializeSession()).then(finish, finish)
    return () => { mounted = false }
  }, [])
  if (!ready) return <Loading />
  return <BrowserRouter><FeedbackProvider><ScrollReset /><Suspense fallback={<Loading />}><Routes>
    <Route path="/app/*" element={<Guard roles={['viewer', 'studio']}><Viewer /></Guard>} />
    <Route path="/studio/*" element={<Guard roles={['studio']}><Studio /></Guard>} />
    <Route path="/admin/*" element={<Guard roles={['super_admin']}><Admin /></Guard>} />
    <Route path="/*" element={<Public />} />
  </Routes></Suspense></FeedbackProvider></BrowserRouter>
}
