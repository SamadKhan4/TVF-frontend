import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, CircleAlert, Clapperboard, Film, Search, X } from 'lucide-react'
import { label } from '../../utils/format.js'

export function Brand({ to = '/' }) {
  return <Link className="brand" to={to} aria-label="TVF home"><span className="brand-mark"><Clapperboard size={20} strokeWidth={1.8} /></span><span>TVF</span></Link>
}

export function Button({ to, variant = 'primary', className = '', children, ...props }) {
  const style = `button button-${variant} ${className}`
  return to ? <Link to={to} className={style} {...props}>{children}</Link> : <button type="button" className={style} {...props}>{children}</button>
}

export function Badge({ value }) {
  const tone = ['published', 'active', 'ready', 'accepted', 'success'].includes(value) ? 'good' :
    ['failed', 'suspended', 'revoked', 'expired', 'cancelled'].includes(value) ? 'bad' :
    ['processing', 'pending', 'uploading', 'paused'].includes(value) ? 'wait' : 'neutral'
  return <span className={`badge badge-${tone}`}>{label(value)}</span>
}

export function Field({ label: title, error, children, hint, ...input }) {
  const id = useId()
  const field = children ? children(id) : <input id={id} aria-invalid={Boolean(error)} aria-describedby={error ? id + '-error' : hint ? id + '-hint' : undefined} {...input} />
  return <div className="field"><label htmlFor={id}>{title}</label>{field}
    {hint && <p className="muted" id={id + '-hint'}>{hint}</p>}
    {error && <p className="field-error" id={id + '-error'} role="alert">{error}</p>}
  </div>
}

export function Select({ id, value, onChange, options, ...props }) {
  return <div className="select-wrap"><select id={id} value={value} onChange={onChange} {...props}>
    {options.map((option) => {
      const [key, title] = Array.isArray(option) ? option : [option, option]
      return <option key={key} value={key}>{title}</option>
    })}
  </select><ChevronDown size={16} aria-hidden="true" /></div>
}

export function SearchInput({ value, onChange, placeholder = 'Search…', title = 'Search' }) {
  return <label className="search-input"><Search size={18} aria-hidden="true" /><input aria-label={title} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} /></label>
}

export function Empty({ title = 'Nothing here yet', message, icon: Icon = Film, children }) {
  return <div className="empty"><span className="empty-icon"><Icon size={23} /></span><h2>{title}</h2>{message && <p>{message}</p>}{children}</div>
}

export function Loading() {
  return <div className="skeleton-wrap" role="status" aria-label="Loading"><div className="skeleton heading" /><div className="skeleton-grid">{Array.from({ length: 3 }, (_, index) => <div className="skeleton" key={index} />)}</div></div>
}

export function Resource({ result, children }) {
  if (result.loading) return <Loading />
  if (result.error) return <Empty title="This page is unavailable" message={result.error.message} icon={CircleAlert}><Button variant="secondary" onClick={result.retry}>Try again</Button></Empty>
  return result.data ? children(result.data) : null
}

export function PageHeader({ kicker, title, description, action }) {
  return <div className="page-header"><div>{kicker && <p className="eyebrow">{kicker}</p>}<h1>{title}</h1>{description && <p className="page-description">{description}</p>}</div>{action}</div>
}

export function Panel({ title, children, action, className = '' }) {
  return <section className={`panel ${className}`}>{(title || action) && <header className="panel-header"><h2>{title}</h2>{action}</header>}{children}</section>
}

export function DataTable({ columns, rows, empty = 'No results match your filters.' }) {
  if (!rows.length) return <Empty title={empty} />
  return <div className="table-scroll" tabIndex={0} role="region" aria-label="Results table"><table><thead><tr>{columns.map(([title]) => <th key={title} scope="col">{title}</th>)}</tr></thead>
    <tbody>{rows.map((row) => <tr key={row.id}>{columns.map(([title, render]) => <td key={title}>{render(row)}</td>)}</tr>)}</tbody>
  </table></div>
}

export function Pagination({ pagination, setPage }) {
  const { page, limit, total } = pagination
  const pages = Math.ceil(total / limit)
  if (pages < 2) return null
  return <nav className="pagination" aria-label="Pagination">
    <Button variant="quiet" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
    <span>Page {page} of {pages}</span>
    <Button variant="quiet" disabled={page === pages} onClick={() => setPage(page + 1)}>Next</Button>
  </nav>
}

export function ConfirmDialog({ title, message, action = 'Confirm', destructive = false, run, close }) {
  const dialog = useRef(null)
  const [busy, setBusy] = useState(false)
  const titleId = useId()
  useEffect(() => { dialog.current?.showModal() }, [])
  const confirm = async () => {
    setBusy(true)
    try { await run() } finally { close() }
  }
  return <dialog className="dialog" ref={dialog} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); if (!busy) close() }}>
    <div className="panel-header"><h2 id={titleId}>{title}</h2><button className="icon-button" aria-label="Close dialog" disabled={busy} onClick={close}><X size={18} /></button></div>
    <p className="muted">{message}</p>
    <div className="form-actions"><Button variant="secondary" autoFocus onClick={close} disabled={busy}>Cancel</Button><Button variant={destructive ? 'danger' : 'primary'} disabled={busy} onClick={confirm}>{busy ? 'Working…' : action}</Button></div>
  </dialog>
}
