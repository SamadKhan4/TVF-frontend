import { lazy, useState } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { BarChart3, Building2, Clapperboard, ClipboardList, Database, FolderOpen, LayoutDashboard, Settings2, TriangleAlert, UsersRound } from 'lucide-react'
import DashboardLayout from '../../components/layout/DashboardLayout.jsx'
import { Badge, Button, DataTable, Field, PageHeader, Pagination, Panel, Resource, SearchInput, Select } from '../../components/ui/ui.jsx'
import { Analytics, Chart, Metrics } from '../../features/analytics/Analytics.jsx'
import { useResource } from '../../hooks/useResource.js'
import { useTable } from '../../hooks/useTable.js'
import { useFeedback } from '../../app/context.js'
import { bytes, count, date, GB } from '../../utils/format.js'

const Studios = lazy(() => import('./Management.jsx').then((module) => ({ default: module.Studios })))
const StudioDetails = lazy(() => import('./Management.jsx').then((module) => ({ default: module.StudioDetails })))
const Users = lazy(() => import('./Management.jsx').then((module) => ({ default: module.Users })))
const Weddings = lazy(() => import('./Management.jsx').then((module) => ({ default: module.AdminWeddings })))
const Videos = lazy(() => import('./Management.jsx').then((module) => ({ default: module.AdminVideos })))
const navigation = [
  ['', 'Overview', LayoutDashboard], ['studios', 'Studios', Building2], ['users', 'Users', UsersRound],
  ['weddings', 'Weddings', FolderOpen], ['videos', 'Films', Clapperboard], ['analytics', 'Analytics', BarChart3],
  ['audit-logs', 'Audit logs', ClipboardList], ['settings', 'Settings', Settings2],
]

function Overview() {
  const result = useResource('/admin')
  return <Resource result={result}>{({ studios, analytics, weddingCount, userCount, failedCount, activity }) => <>
    <PageHeader kicker="Platform overview" title="Control center" description="Monitor studio activity, storage and processing failures." action={<Button to="/admin/analytics" variant="secondary">View analytics</Button>} />
    <Metrics items={[[Building2, 'Active studios', studios.filter((studio) => studio.status === 'active').length, `${studios.length} studios total`],
      [UsersRound, 'Accounts', count(userCount), `${weddingCount} wedding collections`], [Database, 'Delivery this period', bytes(analytics.deliveredBytes), 'Last 30 days'],
      [TriangleAlert, 'Failed films', failedCount],
    ]} />
    <div className="dashboard-split">
      <Chart title="Delivery by day" series={analytics.series} dataKey="deliveredBytes" format={bytes} delivery />
      <Panel title="Recent activity" action={<Link className="text-link text-sm" to="/admin/audit-logs">See audit log</Link>}>
        <DataTable rows={activity} columns={[[ 'Action', (row) => row.action.replaceAll('.', ' · ').replaceAll('_', ' ') ], [ 'Outcome', (row) => <Badge value={row.outcome} /> ], [ 'Date', (row) => date(row.timestamp) ]]} />
      </Panel>
    </div>
  </>}</Resource>
}
function AuditLogs() {
  const { q, setQ, filters, setFilter, setPage, result } = useTable('/admin/audit-logs')
  const columns = [
    ['Event', (entry) => <span className="table-title">{entry.action}</span>],
    ['Actor', (entry) => entry.actorName || entry.actorId], ['Studio', (entry) => entry.studioName || 'Platform'],
    ['Date', (entry) => date(entry.timestamp)], ['Outcome', (entry) => <Badge value={entry.outcome} />],
    ['Details', (entry) => <details><summary className="text-link cursor-pointer min-h-11 content-center">View event</summary><dl className="audit-detail">
      <dt>Target</dt><dd>{entry.targetId}</dd><dt>Event ID</dt><dd>{entry.id}</dd>
      <dt>Time</dt><dd>{new Date(entry.timestamp).toLocaleTimeString()}</dd>
    </dl></details>],
  ]
  return <><PageHeader title="Audit logs" description="Review admin and studio actions in this demo workspace." />
    <div className="filters"><SearchInput title="Search audit actions" value={q} onChange={setQ} /><Select aria-label="Audit outcome" options={[[ '', 'All outcomes' ], [ 'success', 'Success' ], [ 'failed', 'Failed' ]]} value={filters.outcome || ''} onChange={(event) => setFilter('outcome', event.target.value)} /></div>
    <Panel><Resource result={result}>{({ items, pagination }) => <><DataTable columns={columns} rows={items} /><Pagination pagination={pagination} setPage={setPage} /></>}</Resource></Panel>
  </>
}
function PlatformForm({ settings }) {
  const { mutate } = useFeedback()
  const [maxGB, setMaxGB] = useState(String(settings.maxVideoBytes / GB))
  const [signupEnabled, setSignupEnabled] = useState(settings.signupEnabled)
  const [maintenance, setMaintenance] = useState(settings.maintenance)
  const [busy, setBusy] = useState(false)
  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    await mutate('/admin/settings', { method: 'PATCH', body: { maxVideoBytes: Math.round(Number(maxGB) * GB), signupEnabled, maintenance } }, 'Platform settings saved.')
    setBusy(false)
  }
  return <Panel title="Feature settings" className="form-panel"><form className="form-stack" onSubmit={submit}>
    <Field label="Maximum source size in GB" type="number" min=".001" step="any" value={maxGB} onChange={(event) => setMaxGB(event.target.value)} required />
    <label className="check"><input type="checkbox" checked={signupEnabled} onChange={(event) => setSignupEnabled(event.target.checked)} />Allow new demo studio registrations</label>
    <label className="check"><input type="checkbox" checked={maintenance} onChange={(event) => setMaintenance(event.target.checked)} />Pause studio and viewer demo access</label>
    <div><Button type="submit" disabled={busy}>Save platform settings</Button></div>
  </form></Panel>
}
function PlatformSettings() {
  const result = useResource('/admin/settings')
  return <><PageHeader title="Platform settings" description="Configure demo feature flags and the upload file size limit." /><Resource result={result}>{(settings) => <PlatformForm settings={settings} />}</Resource></>
}
export default function AdminRoutes() {
  return <Routes><Route element={<DashboardLayout area="admin" items={navigation} />}>
    <Route index element={<Overview />} /><Route path="studios" element={<Studios />} /><Route path="studios/:id" element={<StudioDetails />} />
    <Route path="users" element={<Users />} /><Route path="weddings" element={<Weddings />} /><Route path="videos" element={<Videos />} />
    <Route path="analytics" element={<Analytics admin />} /><Route path="audit-logs" element={<AuditLogs />} /><Route path="settings" element={<PlatformSettings />} />
    <Route path="*" element={<><PageHeader title="Page unavailable" /><Button to="/admin">Return to admin</Button></>} />
  </Route></Routes>
}
