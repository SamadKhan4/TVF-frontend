import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertTriangle, CloudUpload, Database, Upload } from 'lucide-react'
import { Badge, Button, Empty, Field, PageHeader, Panel, Resource, Select } from '../../components/ui/ui.jsx'
import { useResource } from '../../hooks/useResource.js'
import { useFeedback } from '../../app/context.js'
import { request } from '../../services/api.js'
import { uploadScenarios } from '../../features/uploads/simulation.js'
import { bytes, GB, timecode } from '../../utils/format.js'
import { demoMode } from '../../app/runtime.js'

const sample = { name: 'wedding-master-60gb.mp4', size: 60 * GB, lastModified: 0, type: 'video/mp4' }

function QueueItem({ upload, wedding }) {
  const [busy, setBusy] = useState(false)
  const { mutate, confirm } = useFeedback()
  const change = async (action) => {
    setBusy(true)
    try {
      await mutate(`/uploads/${upload.id}/${action}`, { method: 'POST' }, ({
        pause: 'Demo transfer paused.', resume: 'Demo transfer resumed.', retry: 'Demo upload retry started.', refresh: 'Demo authorization refreshed.', cancel: 'Demo upload cancelled.',
      })[action])
    } finally { setBusy(false) }
  }
  const cancel = () => confirm({
    title: 'Cancel this upload?', message: `The simulated transfer for ${upload.fileName} will stop and its reserved quota will be released.`, destructive: true, action: 'Cancel upload', run: () => change('cancel'),
  })
  const transferring = upload.status === 'uploading'
  const canCancel = !['ready', 'cancelled'].includes(upload.status)
  const remaining = Math.ceil((100 - upload.progress) * .19)
  return <article className="upload-item" aria-label={upload.fileName}>
    <div><h3 className="table-title">{upload.fileName}</h3><p className="upload-meta">{bytes(upload.fileSizeBytes)} · {wedding?.coupleNames} · {upload.category}</p></div>
    <div><Badge value={upload.status} />
      {transferring && <Button variant="quiet" disabled={busy} onClick={() => change('pause')}>Pause</Button>}
      {upload.status === 'paused' && <Button variant="quiet" disabled={busy} onClick={() => change('resume')}>Resume</Button>}
      {upload.status === 'failed' && <Button variant="quiet" disabled={busy} onClick={() => change(upload.scenario === 'expired' ? 'refresh' : 'retry')}>{upload.scenario === 'expired' ? 'Refresh & retry' : 'Retry'}</Button>}
      {canCancel && <Button variant="quiet" disabled={busy} onClick={cancel}>Cancel</Button>}
    </div>
    <div className="upload-progress">
      <progress value={Math.floor(upload.progress)} max="100" aria-label={`Transfer progress for ${upload.fileName}`} />
      <p className="upload-meta">
        {upload.status === 'processing' ? 'Transfer complete · simulated processing in progress' : `${Math.floor(upload.progress)}% transferred`}
        {transferring && ` · ${bytes(upload.fileSizeBytes / 19)}/s simulated · ETA ${timecode(remaining)}`}
      </p>
      {upload.error && <p className="field-error">{upload.error}</p>}
    </div>
  </article>
}

function UploadWorkspace({ weddings, initialWedding }) {
  const [weddingId, setWeddingId] = useState(weddings.find((item) => item.id === initialWedding)?.id || weddings[0]?.id || '')
  const [category, setCategory] = useState('')
  const [scenario, setScenario] = useState('normal')
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [errors, setErrors] = useState([])
  const input = useRef(null)
  const { notify } = useFeedback()
  const info = useResource('/studio/me')
  const enabled = demoMode || info.data?.uploadSimulation === true
  const queue = useResource('/uploads', { pollEvery: enabled && !demoMode ? 1200 : 0 })
  const wedding = weddings.find((item) => item.id === weddingId)
  const currentCategory = wedding?.categories.includes(category) ? category : wedding?.categories[0] || ''
  const add = async (files) => {
    if (!enabled || !files.length || !wedding || !currentCategory || busy) return
    setBusy(true)
    setErrors([])
    const problems = []
    let count = 0
    try {
      for (const { name, size, lastModified, type } of files) {
        if (!type?.startsWith('video/') && !/\.(mp4|mov|mkv|webm|avi|mxf|m4v)$/i.test(name)) {
          problems.push(`${name} · Choose a video file.`)
          continue
        }
        try {
          await request('/videos/init-upload', { method: 'POST', body: {
            weddingId, category: currentCategory, scenario, fileName: name, fileSizeBytes: size, mimeType: type, lastModified, idempotencyKey: crypto.randomUUID(),
          } })
          count += 1
        } catch (error) { problems.push(`${name} · ${error.message}`) }
      }
      if (count) notify(`${count} demo ${count === 1 ? 'file' : 'files'} queued.`)
      setErrors(problems)
    } finally { setBusy(false) }
  }
  return <>
    {enabled && <div className="notice-strip"><AlertTriangle size={17} /><span>Demo upload manager. File selection uses name, type and size only. Transfers and processing are simulated.</span></div>}
    <div className="dashboard-split mb-5">
      <Panel title="Queue films">
        {enabled && wedding ? <>
          <div className="form-grid mb-3">
            <Field label="Wedding collection">{(id) => <Select id={id} options={weddings.map((item) => [item.id, item.coupleNames])} value={weddingId} onChange={(event) => { setWeddingId(event.target.value); setCategory('') }} />}</Field>
            <Field label="Event category">{(id) => <Select id={id} options={wedding.categories} value={currentCategory} onChange={(event) => setCategory(event.target.value)} />}</Field>
          </div>
          <div className={`upload-drop ${dragging ? 'active' : ''}`} onDragOver={(event) => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)}
            onDrop={(event) => { event.preventDefault(); setDragging(false); add(Array.from(event.dataTransfer.files)) }}>
            <CloudUpload size={28} /><p className="table-title">Drag and drop wedding films</p>
            <input ref={input} type="file" accept="video/*,.mxf,.mkv" multiple aria-label="Select video files"
              onChange={(event) => { const files = Array.from(event.currentTarget.files); event.currentTarget.value = ''; add(files) }} />
            <Button disabled={busy} variant="secondary" onClick={() => input.current?.click()}>Choose files</Button>
          </div>
          <div className="toolbar items-end">
            <Field label="Simulation scenario">{(id) => <Select id={id} options={Object.entries(uploadScenarios)} value={scenario} onChange={(event) => setScenario(event.target.value)} />}</Field>
            <Button variant="secondary" disabled={busy} onClick={() => add([sample])}><Upload size={16} />Simulate 60 GB file</Button>
          </div>
          {errors.length > 0 && <ul className="field-error mt-3 text-sm" role="alert">{errors.map((error, index) => <li key={`${index}-${error}`}>{error}</li>)}</ul>}
        </> : enabled ? <Empty title="Create a wedding to queue films"><Button to="/studio/weddings/new">New collection</Button></Empty> : <Resource result={info}><Empty title="Film transfers are awaiting provider setup" /></Resource>}
      </Panel>
      <Panel title="Studio storage"><Resource result={info}>{(studio) => {
        const occupied = studio.usedBytes + studio.reservedBytes
        const left = Math.max(0, studio.quotaBytes - occupied)
        return <div className="form-stack"><p className="table-title flex items-center gap-2"><Database size={17} />{bytes(left)} available</p>
          <progress className="w-full" aria-label="Studio storage used and reserved" value={occupied} max={studio.quotaBytes} />
          <p className="muted text-sm">{bytes(studio.usedBytes)} used · {bytes(studio.reservedBytes)} reserved · {bytes(studio.quotaBytes)} quota</p>
          {left < sample.size && <p className="field-error text-sm">Insufficient quota for another 60 GB file.</p>}
        </div>
      }}</Resource></Panel>
    </div>
    <Panel title="Transfer queue"><Resource result={queue}>{({ items }) => {
      const active = items.filter((item) => !['cancelled', 'ready'].includes(item.status))
      const total = active.reduce((sum, item) => sum + item.fileSizeBytes, 0)
      const percent = total ? Math.floor(active.reduce((sum, item) => sum + item.fileSizeBytes * item.progress, 0) / total) : items.some((item) => item.status === 'ready') ? 100 : 0
      return items.length ? <>
        <div className="upload-progress mb-3"><p className="upload-meta">Overall transfer progress · {percent}%</p><progress value={percent} max="100" aria-label="Overall transfer progress" /></div>
        {items.map((item) => <QueueItem key={item.id} upload={item} wedding={weddings.find((candidate) => candidate.id === item.weddingId)} />)}
      </> : <Empty title="The upload queue is empty" />
    }}</Resource></Panel>
  </>
}

export default function Uploads() {
  const [params] = useSearchParams()
  const weddings = useResource('/weddings')
  return <><PageHeader title="Uploads" description="Queue large wedding films and follow each transfer through processing." /><Resource result={weddings}>{({ items }) =>
    <UploadWorkspace weddings={items} initialWedding={params.get('wedding')} />
  }</Resource></>
}
