import { lazy, useState } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { BarChart3, Clapperboard, Database, FolderOpen, LayoutDashboard, Settings2, Upload, UsersRound } from 'lucide-react'
import DashboardLayout from '../../components/layout/DashboardLayout.jsx'
import { Button, DataTable, Field, PageHeader, Panel, Resource } from '../../components/ui/ui.jsx'
import { Analytics, Chart, Metrics } from '../../features/analytics/Analytics.jsx'
import { useResource } from '../../hooks/useResource.js'
import { useFeedback, useUser } from '../../app/context.js'
import { bytes, count, date } from '../../utils/format.js'

const Weddings = lazy(() => import('./Weddings.jsx').then((module) => ({ default: module.StudioWeddings })))
const Wedding = lazy(() => import('./Weddings.jsx').then((module) => ({ default: module.StudioWedding })))
const WeddingForm = lazy(() => import('./Weddings.jsx').then((module) => ({ default: module.WeddingFormRoute })))
const Videos = lazy(() => import('./Videos.jsx').then((module) => ({ default: module.StudioVideos })))
const VideoEdit = lazy(() => import('./Videos.jsx').then((module) => ({ default: module.FilmEditRoute })))
const Uploads = lazy(() => import('./Uploads.jsx'))
const Clients = lazy(() => import('./Clients.jsx'))
const navigation = [
  ['', 'Overview', LayoutDashboard], ['weddings', 'Weddings', FolderOpen], ['videos', 'Films', Clapperboard],
  ['uploads', 'Uploads', Upload], ['clients', 'Clients', UsersRound], ['analytics', 'Analytics', BarChart3], ['settings', 'Settings', Settings2],
]

function Overview() {
  const result = useResource('/studio/overview')
  return <Resource result={result}>{({ studio, publishedFilms, analytics, activity }) => <>
    <PageHeader kicker="Studio overview" title={studio.name} description="Your collections, viewing activity and storage in one place." action={<Button to="/studio/uploads"><Upload size={17} />Upload films</Button>} />
    <Metrics items={[[FolderOpen, 'Weddings', count(studio.weddingCount)], [Clapperboard, 'Published films', count(publishedFilms)], [Database, 'Storage used', bytes(studio.usedBytes), bytes(studio.reservedBytes) + ' reserved'], [BarChart3, 'Views', count(analytics.views), 'Last 30 days']]} />
    <div className="dashboard-split">
      <Chart title="Daily views" series={analytics.series} dataKey="views" />
      <Panel title="Recent activity" action={<Link className="text-link text-sm" to="/studio/analytics">See analytics</Link>}>
        <DataTable rows={activity} columns={[[ 'Action', (row) => row.action.replaceAll('.', ' · ').replaceAll('_', ' ') ], [ 'Date', (row) => date(row.timestamp) ]]} empty="No recorded demo activity." />
      </Panel>
    </div>
  </>}</Resource>
}
function SettingsForm({ studio }) {
  const user = useUser()
  const { mutate } = useFeedback()
  const [name, setName] = useState(studio.name)
  const [ownerName, setOwnerName] = useState(user.name)
  const [branding, setBranding] = useState(studio.branding)
  const [emailNotifications, setEmailNotifications] = useState(studio.emailNotifications)
  const [busy, setBusy] = useState(false)
  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    const profile = await mutate('/auth/me', { method: 'PATCH', body: { name: ownerName.trim() } }, '')
    if (profile) await mutate('/studio/me', { method: 'PATCH', body: { name: name.trim(), branding, emailNotifications } }, 'Studio settings saved.')
    setBusy(false)
  }
  return <div className="dashboard-split">
    <Panel title="Studio profile"><form className="form-stack" onSubmit={submit}>
      <Field label="Owner name" required maxLength={80} value={ownerName} onChange={(event) => setOwnerName(event.target.value)} />
      <Field label="Owner email" value={user.email} readOnly />
      <Field label="Studio name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
      <Field label="Brand tagline" maxLength={120} value={branding} onChange={(event) => setBranding(event.target.value)} />
      <label className="check"><input type="checkbox" checked={emailNotifications} onChange={(event) => setEmailNotifications(event.target.checked)} />Email notification preference</label>
      <div><Button type="submit" disabled={busy}>Save studio settings</Button></div>
    </form></Panel>
    <Panel title="Storage quota"><p className="table-title mb-2">{bytes(studio.quotaBytes)} total</p><progress className="w-full" aria-label="Studio storage use" value={studio.usedBytes + studio.reservedBytes} max={studio.quotaBytes} /><p className="muted text-sm mt-2">{bytes(studio.usedBytes)} used · {bytes(studio.reservedBytes)} reserved</p></Panel>
  </div>
}
function StudioSettings() {
  const result = useResource('/studio/me')
  return <><PageHeader title="Studio settings" description="Manage your workspace profile, branding and preferences." /><Resource result={result}>{(studio) => <SettingsForm studio={studio} />}</Resource></>
}
export default function StudioRoutes() {
  return <Routes><Route element={<DashboardLayout area="studio" items={navigation} />}>
    <Route index element={<Overview />} /><Route path="weddings" element={<Weddings />} /><Route path="weddings/new" element={<WeddingForm />} />
    <Route path="weddings/:id" element={<Wedding />} /><Route path="weddings/:id/edit" element={<WeddingForm editing />} />
    <Route path="videos" element={<Videos />} /><Route path="videos/:id/edit" element={<VideoEdit />} />
    <Route path="uploads" element={<Uploads />} /><Route path="clients" element={<Clients />} />
    <Route path="analytics" element={<Analytics />} /><Route path="settings" element={<StudioSettings />} />
    <Route path="*" element={<><PageHeader title="Page unavailable" /><Button to="/studio">Return to studio</Button></>} />
  </Route></Routes>
}
