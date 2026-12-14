import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Upload } from 'lucide-react'
import { Badge, Button, DataTable, Field, PageHeader, Pagination, Panel, Resource, SearchInput, Select } from '../../components/ui/ui.jsx'
import { artwork, categories } from '../../utils/catalog.js'
import { useFeedback } from '../../app/context.js'
import { useResource } from '../../hooks/useResource.js'
import { useTable } from '../../hooks/useTable.js'
import { bytes, duration } from '../../utils/format.js'
import { artSource } from '../../utils/artwork.js'

const filmStatuses = [['', 'All statuses'], ['ready', 'Ready'], ['uploading', 'Uploading'], ['paused', 'Paused'], ['processing', 'Processing'], ['failed', 'Failed'], ['cancelled', 'Cancelled']]

export function FilmTable({ weddingId }) {
  const { q, setQ, filters, setFilter, setPage, result } = useTable('/videos', { weddingId })
  const columns = [
    ['Film', (film) => <div className="table-media"><img src={artSource(film.thumbnail)} alt="" /><div><Link className="table-title" to={`/studio/videos/${film.id}/edit`}>{film.title}</Link><span className="table-detail">{film.coupleNames}</span></div></div>],
    ['Event', (film) => film.category], ['Size', (film) => bytes(film.sizeBytes)], ['Length', (film) => film.durationSeconds ? duration(film.durationSeconds) : '—'],
    ['Status', (film) => <><Badge value={film.status} />{film.status === 'ready' && <span className="table-detail">{film.published ? 'Published' : 'Unpublished'}</span>}</>],
    ['Action', (film) => <Button variant="quiet" to={`/studio/videos/${film.id}/edit`}>Edit</Button>],
  ]
  return <><div className="filters"><SearchInput title="Filter studio films" value={q} onChange={setQ} /><Select aria-label="Film status" options={filmStatuses} value={filters.status || ''} onChange={(event) => setFilter('status', event.target.value)} /></div>
    <Panel><Resource result={result}>{({ items, pagination }) => <><DataTable columns={columns} rows={items} /><Pagination pagination={pagination} setPage={setPage} /></>}</Resource></Panel>
  </>
}
export function StudioVideos() {
  return <><PageHeader title="Films" description="Manage film details and publication across your weddings." action={<Button to="/studio/uploads"><Upload size={17} />Upload films</Button>} /><FilmTable /></>
}
export function FilmEditRoute() {
  const { id } = useParams()
  const result = useResource(`/videos/${id}`)
  return <Resource result={result}>{(film) => <FilmEdit key={film.id} film={film} />}</Resource>
}
function FilmEdit({ film }) {
  const [values, setValues] = useState(() => ({ ...film, thumbnail: film.thumbnail || '/art/hero.webp' }))
  const [busy, setBusy] = useState(false)
  const { mutate, confirm } = useFeedback()
  const navigate = useNavigate()
  const wedding = useResource(`/weddings/${film.weddingId}`)
  const field = (key) => ({ value: values[key], onChange: (event) => setValues({ ...values, [key]: event.target.value }) })
  const save = async (event) => {
    event.preventDefault()
    setBusy(true)
    await mutate(`/videos/${film.id}`, { method: 'PATCH', body: { ...values, sortOrder: Number(values.sortOrder) } }, 'Film details saved.')
    setBusy(false)
  }
  const publish = () => {
    const action = film.published ? 'unpublish' : 'publish'
    const run = () => mutate(`/videos/${film.id}/${action}`, { method: 'POST' }, film.published ? 'Film unpublished.' : 'Film published.')
    if (film.published) confirm({ title: 'Unpublish this film?', message: 'Invited viewers will lose access to this film until you publish it again.', action: 'Unpublish', run })
    else run()
  }
  const remove = () => confirm({ title: 'Delete this film?', message: 'The film and its upload records will be removed.', action: 'Delete film', destructive: true,
    run: async () => { if (await mutate(`/videos/${film.id}`, { method: 'DELETE' }, 'Film deleted.')) navigate('/studio/videos') },
  })
  const thumbnails = [...new Set([film.thumbnail || '/art/hero.webp', ...artwork.map((item) => item.src)])]
  return <><PageHeader kicker={film.coupleNames} title="Edit film" action={<Badge value={film.status} />} />
    <Panel className="form-panel"><form className="form-stack" onSubmit={save}>
      <Field label="Film title" required maxLength={120} {...field('title')} />
      <div className="form-grid"><Field label="Event category">{(id) => <Select id={id} options={Array.from(new Set([values.category, ...(wedding.data?.categories || categories)]))} {...field('category')} />}</Field><Field label="Sort order" type="number" min="1" step="1" required {...field('sortOrder')} /></div>
      <Field label="Description">{(id) => <textarea id={id} maxLength={800} {...field('description')} />}</Field>
      <Field label="Demo thumbnail">{(id) => <Select id={id} options={thumbnails.map((src) => [src, artwork.find((item) => item.src === src)?.name || 'Wedding cover'])} {...field('thumbnail')} />}</Field>
      <img className="cover-preview" src={artSource(values.thumbnail)} alt="Selected film thumbnail" />
      <div className="form-actions"><Button variant="quiet" onClick={remove}>Delete film</Button>{film.status === 'ready' && <>
        <Button variant="quiet" to={`/app/watch/${film.id}`}>Preview film</Button>
        <Button variant="secondary" onClick={publish}>{film.published ? 'Unpublish' : 'Publish film'}</Button>
      </>}<Button type="submit" disabled={busy}>Save film</Button></div>
    </form></Panel>
  </>
}
