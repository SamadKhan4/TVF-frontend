import { lazy, useState } from 'react'
import { Route, Routes, useParams, useSearchParams } from 'react-router-dom'
import { Bookmark, Clock3, Search, Trash2 } from 'lucide-react'
import ViewerLayout from '../../components/layout/ViewerLayout.jsx'
import { Button, Empty, PageHeader, Resource, SearchInput, Select } from '../../components/ui/ui.jsx'
import { FilmCard, FilmGrid, Hero, MediaRow, WeddingCard } from '../../components/media/media.jsx'
import { categories, highlightsCategory, shortsCategory } from '../../mocks/fixtures.js'
import { useResource } from '../../hooks/useResource.js'
import { useFeedback } from '../../app/context.js'
import { queryPath } from '../../services/api.js'

const Watch = lazy(() => import('./Watch.jsx'))
const Profile = lazy(() => import('./Profile.jsx'))
const categoryOptions = [['', 'All categories'], ...categories]

function Home() {
  const result = useResource('/library')
  const [selected, setSelected] = useState(0)
  return <Resource result={result}>{(library) => {
    const { weddings, videos, history, watchlist } = library
    const wedding = weddings[selected] || weddings[0]
    if (!wedding) return <div className="cinema-content"><Empty title="Your cinema is waiting" message="Wedding collections appear here when your studio grants access." /></div>
    const published = videos.filter((film) => film.status === 'ready' && film.published)
    const shorts = published.filter((film) => film.category === shortsCategory)
    const highlights = published.filter((film) => film.category === highlightsCategory)
    const recent = published.filter((film) => film.category !== shortsCategory && film.category !== highlightsCategory).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 7)
    const trailer = videos.find((film) => film.weddingId === wedding.id && film.category === 'Teaser' && film.status === 'ready')
    const card = (film, portrait = false) => <FilmCard key={film.id} film={film} portrait={portrait} history={history.find((row) => row.videoId === film.id)} saved={watchlist.some((row) => row.videoId === film.id)} />
    const events = ['Ceremony', 'Sangeet', 'Mehndi', 'Haldi'].map((category) => [category, recent.length ? videos.filter((video) => video.category === category && video.status === 'ready') : []])
    return <><Hero wedding={wedding} film={trailer} picks={weddings} selected={selected} select={setSelected} />
      <div className="cinema-content viewer-home">
        {recent.length > 0 && <MediaRow title="Recently Added">{recent.map((film) => card(film))}</MediaRow>}
        {history.some((entry) => !entry.completed) && <MediaRow title="Continue Watching">{history.filter((entry) => !entry.completed).map((row) => card(row.film))}</MediaRow>}
        <MediaRow title="My Weddings" browseTo="/app/weddings">{weddings.map((item) => <WeddingCard key={item.id} wedding={item} />)}</MediaRow>
        {shorts.length > 0 && <MediaRow title="Shorts" browseTo="/app/shorts" portrait>{shorts.map((film) => card(film, true))}</MediaRow>}
        {highlights.length > 0 && <MediaRow title="Highlights" browseTo="/app/highlights">{highlights.map((film) => card(film))}</MediaRow>}
        {events.filter(([, films]) => films.length).map(([category, films]) => <MediaRow key={category} title={category}>{films.map((film) => card(film))}</MediaRow>)}
      </div>
    </>
  }}</Resource>
}

function ViewerPage({ title, description, action, children }) {
  return <div className="cinema-content viewer-heading"><PageHeader title={title} description={description} action={action} />{children}</div>
}

function Weddings() {
  const [q, setQ] = useState('')
  const [order, setOrder] = useState('date')
  const result = useResource(queryPath('/weddings', { q }))
  return <ViewerPage title="My Weddings" description="The private collections shared with you.">
    <div className="filters"><SearchInput title="Search weddings" value={q} onChange={setQ} placeholder="Search couples, collections or places" /><Select aria-label="Sort weddings" value={order} onChange={(event) => setOrder(event.target.value)} options={[[ 'date', 'Newest first' ], [ 'name', 'Couple name' ]]} /></div>
    <Resource result={result}>{({ items }) => items.length ? <div className="media-grid">
      {[...items].sort((a, b) => order === 'date' ? b.eventDate.localeCompare(a.eventDate) : a.coupleNames.localeCompare(b.coupleNames)).map((wedding) => <WeddingCard key={wedding.id} wedding={wedding} />)}
    </div> : <Empty title="No weddings found" message="Try another search or check back after your studio shares a collection." />}</Resource>
  </ViewerPage>
}
function Wedding() {
  const { weddingId } = useParams()
  const [category, setCategory] = useState('')
  const result = useResource('/library')
  return <Resource result={result}>{(library) => {
    const wedding = library.weddings.find((item) => item.id === weddingId)
    if (!wedding) return <ViewerPage title="Collection unavailable"><Empty title="This wedding is unavailable"><Button to="/app/weddings">My Weddings</Button></Empty></ViewerPage>
    const films = library.videos.filter((film) => film.weddingId === wedding.id && film.status === 'ready')
    const teaser = films.find((film) => film.category === 'Teaser') || films[0]
    const shown = films.filter((film) => !category || film.category === category)
    return <><Hero wedding={wedding} film={teaser} compact /><div className="cinema-content">
      <div className="media-heading"><h2>{category || 'All films'}</h2><Select aria-label="Filter wedding films by category" options={[[ '', 'All categories' ], ...wedding.categories]} value={category} onChange={(event) => setCategory(event.target.value)} /></div>
      {shown.length ? <FilmGrid films={shown} library={library} /> : <Empty title="No films in this category yet" />}
    </div></>
  }}</Resource>
}
function SearchPage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') || ''
  const category = params.get('category') || ''
  function updateFilter(name, value) {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next, { replace: true })
  }
  const result = useResource(queryPath('/search', { q, category }))
  const library = useResource('/library')
  return <ViewerPage title="Search" description="Find weddings and films in your cinema.">
    <div className="filters"><SearchInput title="Search your cinema" value={q} onChange={(value) => updateFilter('q', value)} placeholder="Try a couple, film or category" /><Select aria-label="Filter by category" value={category} onChange={(event) => updateFilter('category', event.target.value)} options={categoryOptions} /></div>
    <Resource result={result}>{({ weddings, videos }) => weddings.items.length || videos.items.length ? <>
      {weddings.items.length > 0 && <section className="media-section"><div className="media-heading"><h2>Weddings</h2></div><div className="media-grid">{weddings.items.map((wedding) => <WeddingCard key={wedding.id} wedding={wedding} />)}</div></section>}
      {videos.items.length > 0 && <section className="media-section"><div className="media-heading"><h2>Films</h2></div><FilmGrid films={videos.items} library={library.data} /></section>}
    </> : <Empty title="No matching films or weddings" message="Try a different title or category." icon={Search} />}</Resource>
  </ViewerPage>
}
function EditCollection({ category }) {
  const result = useResource('/library')
  return <ViewerPage title={category}><Resource result={result}>{(library) => {
    const films = library.videos.filter((film) => film.category === category && film.status === 'ready' && film.published)
    return films.length ? <FilmGrid films={films} library={library} portrait={category === shortsCategory} /> : <Empty title={`No ${category.toLowerCase()} yet`} />
  }}</Resource></ViewerPage>
}
function MyList() {
  const result = useResource('/library')
  return <ViewerPage title="My List" description="The films you’ve saved to watch again."><Resource result={result}>{(library) => library.watchlist.length ?
    <FilmGrid films={library.watchlist.map((row) => row.film)} library={library} /> :
    <Empty title="Your list is empty" message="Save a film with the bookmark on its thumbnail." icon={Bookmark}><Button to="/app/weddings">Browse weddings</Button></Empty>
  }</Resource></ViewerPage>
}
function History() {
  const result = useResource('/library')
  const { mutate, confirm } = useFeedback()
  const remove = (film) => confirm({ title: 'Remove from history?', message: `Saved progress for ${film.title} will be cleared.`, destructive: true, action: 'Remove', run: () => mutate(`/history/${film.id}`, { method: 'DELETE' }, 'Watch history removed.') })
  return <ViewerPage title="Watch history" description="Pick up a film where you left it."><Resource result={result}>{({ history, watchlist }) => history.length ?
    <div className="media-grid">{history.map((row) => <div key={row.videoId}>
      <FilmCard film={row.film} history={row} saved={watchlist.some((item) => item.videoId === row.videoId)} />
      <div className="history-actions"><Button to={`/app/watch/${row.videoId}`} variant="quiet">{row.completed ? 'Watch again' : 'Resume'}</Button><button type="button" className="icon-button" aria-label={`Remove ${row.film.title} from history`} onClick={() => remove(row.film)}><Trash2 size={16} /></button></div>
    </div>)}</div> : <Empty title="Your watch history is empty" icon={Clock3}><Button to="/app">Browse films</Button></Empty>
  }</Resource></ViewerPage>
}
export default function ViewerRoutes() {
  return <Routes><Route element={<ViewerLayout />}>
    <Route index element={<Home />} />
    <Route path="weddings" element={<Weddings />} />
    <Route path="weddings/:weddingId" element={<Wedding />} />
    <Route path="watch/:videoId" element={<Watch />} />
    <Route path="search" element={<SearchPage />} />
    <Route path="shorts" element={<EditCollection category={shortsCategory} />} />
    <Route path="highlights" element={<EditCollection category={highlightsCategory} />} />
    <Route path="my-list" element={<MyList />} />
    <Route path="history" element={<History />} />
    <Route path="profile" element={<Profile />} />
    <Route path="*" element={<ViewerPage title="Page unavailable"><Button to="/app">Go to cinema</Button></ViewerPage>} />
  </Route></Routes>
}
