import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Copy, MailPlus } from 'lucide-react'
import { Badge, Button, DataTable, Empty, Field, PageHeader, Pagination, Panel, Resource, SearchInput, Select } from '../../components/ui/ui.jsx'
import { useFeedback } from '../../app/context.js'
import { useResource } from '../../hooks/useResource.js'
import { useTable } from '../../hooks/useTable.js'
import { date } from '../../utils/format.js'
import { demoMode } from '../../app/runtime.js'

export function InviteForm({ weddings, initialWedding }) {
  const [weddingId, setWeddingId] = useState(initialWedding || weddings[0]?.id || '')
  const [email, setEmail] = useState('')
  const [days, setDays] = useState('7')
  const [busy, setBusy] = useState(false)
  const [link, setLink] = useState(null)
  const { mutate, notify } = useFeedback()
  if (!weddings.length) return <Panel title="Invite a viewer"><Empty title="Create a collection first"><Button to="/studio/weddings/new">New collection</Button></Empty></Panel>
  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    const invite = await mutate(`/weddings/${weddingId}/invitations`, { method: 'POST', body: { email, days: Number(days) } }, demoMode ? 'Demo invitation created.' : 'Invitation emailed.')
    if (invite) {
      setLink(invite.token ? `/invite/${invite.token}` : null)
      setEmail('')
    }
    setBusy(false)
  }
  return <Panel title="Invite a viewer"><form onSubmit={submit} className="form-stack">
    <Field label="Wedding collection">{(id) => <Select id={id} value={weddingId} onChange={(event) => setWeddingId(event.target.value)} options={weddings.map((wedding) => [wedding.id, wedding.coupleNames])} />}</Field>
    <Field label="Viewer email" type="email" placeholder="viewer@example.com" value={email} onChange={(event) => setEmail(event.target.value)} required />
    <Field label="Invitation expires">{(id) => <Select id={id} options={[[ '1', 'In 1 day' ], [ '7', 'In 7 days' ], [ '30', 'In 30 days' ]]} value={days} onChange={(event) => setDays(event.target.value)} />}</Field>
    <div><Button type="submit" disabled={busy}><MailPlus size={17} />Create invitation</Button></div>
  </form>
    {link && <div className="form-stack mt-4">
      <Field label="Demo invitation link" value={window.location.origin + link} readOnly hint="Preview the link in this tab. Sign out on the invitation page to accept as the invited viewer." onFocus={(event) => event.currentTarget.select()} />
      <div className="toolbar"><Button onClick={async () => {
        try { await navigator.clipboard.writeText(window.location.origin + link); notify('Demo invitation link copied.') }
        catch { notify('Select the link field to copy it manually.', 'error') }
      }} variant="secondary"><Copy size={16} />Copy link</Button><Button to={link} variant="quiet">Preview invitation</Button></div>
    </div>}
  </Panel>
}
export function AccessPanel({ weddingId }) {
  const result = useResource(weddingId ? `/weddings/${weddingId}/access` : null)
  const { mutate, confirm } = useFeedback()
  const revoke = (viewer) => confirm({
    title: 'Revoke viewer access?', message: `${viewer.email} will lose access to this wedding collection.`, destructive: true, action: 'Revoke access',
    run: () => mutate(`/weddings/${weddingId}/access/${viewer.id}`, { method: 'DELETE' }, 'Viewer access revoked.'),
  })
  return <Panel title="Active viewer access"><Resource result={result}>{({ items }) =>
    <DataTable rows={items} columns={[[ 'Viewer', (viewer) => <><span className="table-title">{viewer.name}</span><span className="table-detail">{viewer.email}</span></> ], [ 'Action', (viewer) => <Button variant="quiet" onClick={() => revoke(viewer)}>Revoke access</Button> ]]} empty="No viewers have access yet." />
  }</Resource></Panel>
}
export default function Clients() {
  const weddings = useResource('/weddings')
  const [accessWedding, setAccessWedding] = useState('')
  const { q, setQ, filters, setFilter, setPage, result } = useTable('/studio/invitations')
  const { mutate, confirm } = useFeedback()
  const revoke = (invite) => confirm({
    title: 'Revoke this invitation?', message: `The invitation link for ${invite.email} will become unavailable.`, destructive: true, action: 'Revoke invitation',
    run: () => mutate(`/invitations/${invite.id}`, { method: 'DELETE' }, 'Invitation revoked.'),
  })
  const columns = [
    ['Viewer', (invite) => <><span className="table-title">{invite.email}</span><span className="table-detail">{invite.coupleNames}</span></>],
    ['Expiration', (invite) => date(invite.expiresAt)], ['Status', (invite) => <Badge value={invite.status} />],
    ['Action', (invite) => invite.status === 'pending' ? <div className="toolbar">{invite.token && <Link className="text-link" to={`/invite/${invite.token}`}>Preview</Link>}<Button variant="quiet" onClick={() => revoke(invite)}>Revoke</Button></div> : '—'],
  ]
  return <><PageHeader title="Clients & invitations" description="Invite viewers and review access to each wedding." />
    <Resource result={weddings}>{({ items }) => <div className="dashboard-split mb-5">
      <InviteForm weddings={items} />
      {items.length > 0 && <div className="form-stack">
        <Field label="Manage access for">{(id) => <Select id={id} value={accessWedding || items[0].id} onChange={(event) => setAccessWedding(event.target.value)} options={items.map((wedding) => [wedding.id, wedding.coupleNames])} />}</Field>
        <AccessPanel weddingId={accessWedding || items[0].id} />
      </div>}
    </div>}</Resource>
    <div className="filters"><SearchInput title="Filter invitations" value={q} onChange={setQ} /><Select aria-label="Invitation status" value={filters.status || ''} options={[[ '', 'All invitation statuses' ], ...['Pending', 'Accepted', 'Expired', 'Revoked'].map((value) => [value.toLowerCase(), value])]} onChange={(event) => setFilter('status', event.target.value)} /></div>
    <Panel title="Invitations"><Resource result={result}>{({ items, pagination }) => <><DataTable columns={columns} rows={items} /><Pagination pagination={pagination} setPage={setPage} /></>}</Resource></Panel>
  </>
}
