import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Plus, Upload } from 'lucide-react'
import { Badge, Button, DataTable, Empty, Field, PageHeader, Pagination, Panel, Resource, SearchInput, Select } from '../../components/ui/ui.jsx'
import { artwork, categories } from '../../utils/catalog.js'
import { useFeedback } from '../../app/context.js'
import { useResource } from '../../hooks/useResource.js'
import { useTable } from '../../hooks/useTable.js'
import { date } from '../../utils/format.js'
import { artSource } from '../../utils/artwork.js'
import { AccessPanel, InviteForm } from './Clients.jsx'
import { FilmTable } from './Videos.jsx'

const covers = [{ name: 'Garden mandap', src: '/art/hero.webp' }, ...artwork]
const states = [['', 'All statuses'], ['draft', 'Draft'], ['published', 'Published'], ['archived', 'Archived']]

export function StudioWeddings() {
  const { q, setQ, filters, setFilter, setPage, result } = useTable('/weddings')
  const columns = [
    ['Wedding', (wedding) => <div className="table-media"><img src={artSource(wedding.cover)} alt="" /><div><Link className="table-title" to={`/studio/weddings/${wedding.id}`}>{wedding.coupleNames}</Link><span className="table-detail">{wedding.title}</span></div></div>],
    ['Event date', (wedding) => date(wedding.eventDate)], ['Films', (wedding) => wedding.filmCount],
    ['Status', (wedding) => <Badge value={wedding.status} />],
    ['Action', (wedding) => <Button variant="quiet" to={`/studio/weddings/${wedding.id}/edit`}>Edit</Button>],
  ]
  return <><PageHeader title="Weddings" description="Create collections and decide when viewers can open them." action={<Button to="/studio/weddings/new"><Plus size={17} />New collection</Button>} />
    <div className="filters"><SearchInput title="Filter wedding collections" value={q} onChange={setQ} /><Select aria-label="Wedding status" options={states} value={filters.status || ''} onChange={(event) => setFilter('status', event.target.value)} /></div>
    <Panel><Resource result={result}>{({ items, pagination }) => <><DataTable columns={columns} rows={items} /><Pagination pagination={pagination} setPage={setPage} /></>}</Resource></Panel>
  </>
}
export function WeddingFormRoute({ editing = false }) {
  const { id } = useParams()
  const result = useResource(editing ? `/weddings/${id}` : null)
  return editing ? <Resource result={result}>{(wedding) => <WeddingForm key={wedding.id} wedding={wedding} />}</Resource> : <WeddingForm />
}
function WeddingForm({ wedding }) {
  const [values, setValues] = useState(() => wedding ? { ...wedding, cover: wedding.cover || '/art/hero.webp' } : { coupleNames: '', title: '', eventDate: '', location: '', description: '', cover: '/art/hero.webp', categories: [...categories] })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { mutate } = useFeedback()
  const navigate = useNavigate()
  const field = (key) => ({ value: values[key], onChange: (event) => setValues({ ...values, [key]: event.target.value }) })
  const toggle = (category) => setValues({ ...values, categories: values.categories.includes(category) ? values.categories.filter((item) => item !== category) : [...values.categories, category] })
  const submit = async (event) => {
    event.preventDefault()
    if (!values.categories.length) { setError('Select at least one event category.'); return }
    setError('')
    setBusy(true)
    const saved = await mutate(wedding ? `/weddings/${wedding.id}` : '/weddings', { method: wedding ? 'PATCH' : 'POST', body: values }, wedding ? 'Collection updated.' : 'Draft collection created.')
    if (saved) navigate(`/studio/weddings/${saved.id}`)
    else setBusy(false)
  }
  return <><PageHeader title={wedding ? 'Edit collection' : 'New collection'} description="Set the details and artwork for this invitation-only wedding." />
    <Panel className="form-panel"><form onSubmit={submit} className="form-stack">
      <div className="form-grid">
        <Field label="Couple names" placeholder="Aarav & Meera" required maxLength={80} {...field('coupleNames')} />
        <Field label="Collection title" placeholder="The Wedding Story" required maxLength={100} {...field('title')} />
        <Field label="Wedding date" type="date" required {...field('eventDate')} />
        <Field label="Location (optional)" maxLength={120} {...field('location')} />
      </div>
      <Field label="Description">{(id) => <textarea id={id} maxLength={800} {...field('description')} />}</Field>
      <div className="form-grid">
        <Field label="Demo cover artwork">{(id) => <Select id={id} options={covers.map((cover) => [cover.src, cover.name])} {...field('cover')} />}</Field>
        <Field label="Visibility" value="Private · invitation only" readOnly />
      </div>
      <img className="cover-preview" src={artSource(values.cover)} alt="Selected collection cover" />
      <fieldset className="field"><legend>Event categories</legend><div className="check-grid">{categories.map((category) =>
        <label className="check" key={category}><input type="checkbox" checked={values.categories.includes(category)} onChange={() => toggle(category)} />{category}</label>,
      )}</div>{error && <p className="field-error" role="alert">{error}</p>}</fieldset>
      <div className="form-actions"><Button to={wedding ? `/studio/weddings/${wedding.id}` : '/studio/weddings'} variant="secondary">Cancel</Button><Button type="submit" disabled={busy}>{wedding ? 'Save collection' : 'Create collection'}</Button></div>
    </form></Panel>
  </>
}
export function StudioWedding() {
  const { id } = useParams()
  const navigate = useNavigate()
  const result = useResource(`/weddings/${id}`)
  const { mutate, confirm } = useFeedback()
  const [tab, setTab] = useState('films')
  const remove = (wedding) => confirm({
    title: 'Delete this collection?', message: `${wedding.coupleNames}’s films, invitations and viewer access will be removed together.`, action: 'Delete collection', destructive: true,
    run: async () => { if (await mutate(`/weddings/${id}`, { method: 'DELETE' }, 'Collection deleted.')) navigate('/studio/weddings') },
  })
  const publish = (wedding) => {
    const visible = wedding.status === 'published'
    const run = () => mutate(`/weddings/${id}/${visible ? 'unpublish' : 'publish'}`, { method: 'POST' }, visible ? 'Collection unpublished.' : 'Collection published.')
    if (visible) confirm({ title: 'Unpublish this collection?', message: 'Invited viewers will lose access until you publish it again.', action: 'Unpublish', run })
    else run()
  }
  return <Resource result={result}>{(wedding) => <><PageHeader kicker="Wedding collection" title={wedding.coupleNames} description={`${wedding.title} · ${date(wedding.eventDate)}${wedding.location ? ' · ' + wedding.location : ''}`} action={<Badge value={wedding.status} />} />
    <div className="toolbar mb-5">
      <Button to={`/studio/weddings/${id}/edit`} variant="secondary">Edit collection</Button>
      <Button to={`/studio/uploads?wedding=${id}`} variant="secondary"><Upload size={16} />Upload films</Button>
      <Button onClick={() => publish(wedding)}>{wedding.status === 'published' ? 'Unpublish' : 'Publish collection'}</Button>
      <Button variant="quiet" onClick={() => remove(wedding)}>Delete collection</Button>
    </div>
    <div className="toolbar mb-4" aria-label="Collection sections">
      <Button variant={tab === 'films' ? 'primary' : 'secondary'} aria-pressed={tab === 'films'} onClick={() => setTab('films')}>Films</Button>
      <Button variant={tab === 'access' ? 'primary' : 'secondary'} aria-pressed={tab === 'access'} onClick={() => setTab('access')}>Client access</Button>
    </div>
    {tab === 'films' ? <FilmTable weddingId={id} /> : <div className="dashboard-split"><InviteForm weddings={[wedding]} initialWedding={id} /><AccessPanel weddingId={id} /></div>}
    {!wedding.description && tab === 'films' && wedding.status === 'draft' && <Empty title="Add films to complete the collection" message="You can publish the collection now or build it as a draft." />}
  </>}</Resource>
}
