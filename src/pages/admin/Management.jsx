import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge, Button, DataTable, Field, PageHeader, Pagination, Panel, Resource, SearchInput, Select } from '../../components/ui/ui.jsx'
import { useFeedback, useUser } from '../../app/context.js'
import { useResource } from '../../hooks/useResource.js'
import { useTable } from '../../hooks/useTable.js'
import { bytes, date, GB, label } from '../../utils/format.js'

const stateOptions = (values) => [['', 'All statuses'], ...values.map((value) => [value, label(value)])]

function ManagementList({ title, description, path, columns, statuses, children }) {
  const { q, setQ, filters, setFilter, setPage, result } = useTable(path)
  return <><PageHeader title={title} description={description} />
    <div className="filters"><SearchInput title={`Filter ${title.toLowerCase()}`} value={q} onChange={setQ} />
      {statuses && <Select aria-label="Filter by status" options={stateOptions(statuses)} value={filters.status || ''} onChange={(event) => setFilter('status', event.target.value)} />}
      {children?.(filters, setFilter)}
    </div>
    <Panel><Resource result={result}>{({ items, pagination }) => <><DataTable columns={columns} rows={items} /><Pagination pagination={pagination} setPage={setPage} /></>}</Resource></Panel>
  </>
}
export function Studios() {
  const columns = [
    ['Studio', (studio) => <Link className="table-title" to={`/admin/studios/${studio.id}`}>{studio.name}</Link>],
    ['Status', (studio) => <Badge value={studio.status} />], ['Weddings', (studio) => studio.weddingCount],
    ['Used / reserved', (studio) => `${bytes(studio.usedBytes)} / ${bytes(studio.reservedBytes)}`], ['Quota', (studio) => bytes(studio.quotaBytes)],
    ['Action', (studio) => <Button variant="quiet" to={`/admin/studios/${studio.id}`}>Manage studio</Button>],
  ]
  return <ManagementList title="Studios" description="Review studio accounts, status and storage quotas." path="/admin/studios" columns={columns} statuses={['active', 'suspended']} />
}

function StudioManagement({ studio }) {
  const { mutate, confirm } = useFeedback()
  const [quota, setQuota] = useState(String(studio.quotaBytes / GB))
  const [busy, setBusy] = useState(false)
  const save = async (event) => {
    event.preventDefault()
    setBusy(true)
    await mutate(`/admin/studios/${studio.id}`, { method: 'PATCH', body: { quotaBytes: Math.round(Number(quota) * GB) } }, 'Studio quota updated.')
    setBusy(false)
  }
  const toggle = () => {
    const active = studio.status === 'active'
    confirm({ title: active ? 'Suspend this studio?' : 'Activate this studio?', message: active ? 'The studio and its viewers will lose access to its collections in demo mode.' : 'Studio access and eligible viewer access will be restored.', action: active ? 'Suspend studio' : 'Activate studio', destructive: active,
      run: () => mutate(`/admin/studios/${studio.id}`, { method: 'PATCH', body: { status: active ? 'suspended' : 'active' } }, active ? 'Studio suspended.' : 'Studio activated.'),
    })
  }
  return <><PageHeader kicker="Studio management" title={studio.name} description={`${studio.weddingCount} wedding collections · ${bytes(studio.usedBytes)} used · ${bytes(studio.reservedBytes)} reserved`} action={<Badge value={studio.status} />} />
    <div className="dashboard-split">
      <Panel title="Storage quota"><form className="form-stack" onSubmit={save}>
        <Field label="Quota in GB" type="number" value={quota} step="any" min=".001" onChange={(event) => setQuota(event.target.value)} required />
        <div><Button type="submit" disabled={busy}>Save quota</Button></div>
      </form></Panel>
      <Panel title="Support actions"><p className="muted text-sm mb-3">Account and quota changes appear in the audit log.</p><Button variant={studio.status === 'active' ? 'danger' : 'secondary'} onClick={toggle}>{studio.status === 'active' ? 'Suspend studio' : 'Activate studio'}</Button></Panel>
    </div>
    <Panel title="Studio accounts" className="mt-4"><DataTable rows={studio.accounts} columns={[[ 'Name', (user) => user.name ], [ 'Email', (user) => user.email ], [ 'Status', (user) => <Badge value={user.status} /> ]]} /></Panel>
  </>
}
export function StudioDetails() {
  const { id } = useParams()
  const result = useResource(`/admin/studios/${id}`)
  return <Resource result={result}>{(studio) => <StudioManagement key={studio.id} studio={studio} />}</Resource>
}
export function Users() {
  const { mutate, confirm } = useFeedback()
  const admin = useUser()
  const toggle = (user) => {
    const active = user.status === 'active'
    confirm({ title: active ? 'Suspend this account?' : 'Activate this account?', message: active ? `${user.email} will lose demo sign-in access.` : `${user.email} can sign in again.`, action: active ? 'Suspend account' : 'Activate account', destructive: active,
      run: () => mutate(`/admin/users/${user.id}`, { method: 'PATCH', body: { status: active ? 'suspended' : 'active' } }, 'Account status updated.'),
    })
  }
  const columns = [
    ['Account', (user) => <><span className="table-title">{user.name}</span><span className="table-detail">{user.email}</span></>],
    ['Role', (user) => label(user.role)], ['Status', (user) => <Badge value={user.status} />],
    ['Action', (user) => user.id === admin.id ? 'Current account' : <Button variant="quiet" onClick={() => toggle(user)}>{user.status === 'active' ? 'Suspend' : 'Activate'}</Button>],
  ]
  return <ManagementList title="Users" description="Find viewer, studio and administrator accounts." path="/admin/users" columns={columns} statuses={['active', 'suspended']}>
    {(filters, setFilter) => <Select aria-label="Filter account role" value={filters.role || ''} options={[[ '', 'All roles' ], [ 'viewer', 'Viewer' ], [ 'studio', 'Studio' ], [ 'super_admin', 'Super admin' ]]} onChange={(event) => setFilter('role', event.target.value)} />}
  </ManagementList>
}
export function AdminWeddings() {
  const columns = [
    ['Collection', (item) => <><span className="table-title">{item.coupleNames}</span><span className="table-detail">{item.title}</span></>],
    ['Studio', (item) => item.studioName], ['Date', (item) => date(item.eventDate)], ['Films', (item) => item.filmCount], ['Status', (item) => <Badge value={item.status} />],
  ]
  return <ManagementList title="Weddings" description="Review collection metadata across all studios." path="/admin/weddings" columns={columns} statuses={['published', 'draft', 'archived']} />
}
export function AdminVideos() {
  const { mutate, confirm } = useFeedback()
  const action = (film, retrying) => confirm({
    title: retrying ? 'Retry this failed film?' : 'Delete failed film metadata?',
    message: retrying ? `Start another simulated attempt for ${film.title}.` : `The failed demo record for ${film.title} will be removed.`,
    action: retrying ? 'Retry film' : 'Delete film metadata', destructive: !retrying,
    run: () => mutate(`/admin/videos/${film.id}${retrying ? '/retry' : ''}`, { method: retrying ? 'POST' : 'DELETE' }, retrying ? 'Demo retry started.' : 'Film metadata deleted.'),
  })
  const columns = [
    ['Film', (item) => <><span className="table-title">{item.title}</span><span className="table-detail">{item.coupleNames}</span></>],
    ['Studio', (item) => item.studioName], ['Source size', (item) => bytes(item.sizeBytes)], ['State', (item) => <Badge value={item.status} />],
    ['Action', (item) => ['failed', 'cancelled'].includes(item.status) ? <div className="toolbar">{item.status === 'failed' && <Button variant="quiet" onClick={() => action(item, true)}>Retry</Button>}<Button variant="quiet" onClick={() => action(item, false)}>Delete</Button></div> : '—'],
  ]
  return <ManagementList title="Films" description="Inspect source sizes and processing status across studios." path="/admin/videos" columns={columns} statuses={['ready', 'processing', 'uploading', 'paused', 'failed', 'cancelled']} />
}
