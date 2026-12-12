import { BarChart3, Clock3, Database, Radio, Wallet } from 'lucide-react'
import { PageHeader, Panel, Resource, Select } from '../../components/ui/ui.jsx'
import { queryPath } from '../../services/api.js'
import { useResource } from '../../hooks/useResource.js'
import { bytes, count, date } from '../../utils/format.js'
import { useState } from 'react'
import { demoMode } from '../../app/runtime.js'

export function Metrics({ items }) {
  return <div className="metric-grid">{items.map(([Icon, title, value, hint]) => <div className="metric" key={title}><Icon size={20} /><p className="metric-label">{title}</p><strong>{value}</strong>{hint && <small>{hint}</small>}</div>)}</div>
}
export function Chart({ series, title, dataKey, delivery = false, format = count }) {
  if (!series.length) return <Panel title={title}><p className="muted">No measurements in this period.</p></Panel>
  const max = Math.max(1, ...series.map((row) => row[dataKey]))
  return <Panel title={title}>
    <div className="chart" role="img" aria-label={`${title}. From ${format(series[0][dataKey])} to ${format(series.at(-1)[dataKey])}. Highest value ${format(max)}.`}>
      {series.map((row) => <div className={`chart-bar ${delivery ? 'delivery' : ''}`} key={row.day} style={{ height: `${row[dataKey] / max * 100}%` }} title={`${date(row.day)} · ${format(row[dataKey])}`} />)}
    </div>
    <div className="chart-labels"><span>{date(series[0].day)}</span><span>{date(series.at(-1).day)}</span></div>
  </Panel>
}
export function Analytics({ admin = false }) {
  const [period, setPeriod] = useState('30')
  const result = useResource(queryPath(admin ? '/admin/analytics' : '/studio/analytics', { period }))
  const dollars = (value) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value)
  return <><PageHeader title={admin ? 'Platform analytics' : 'Studio analytics'} description={demoMode ? (admin ? 'Demo storage, delivery and estimated cost.' : 'Demo engagement, delivery and storage.') : 'Recorded viewing activity and storage usage.'} action={
    <Select aria-label="Analytics date range" options={[[ '30', 'Last 30 days' ], [ '7', 'Last 7 days' ]]} value={period} onChange={(event) => setPeriod(event.target.value)} />
  } /><Resource result={result}>{(data) => <>
    <Metrics items={admin ? [[Database, 'Storage', bytes(data.storedBytes)], [Radio, 'Delivery', bytes(data.deliveredBytes)], [Wallet, 'Estimated period cost', data.estimatedCost == null ? '—' : dollars(data.estimatedCost), demoMode ? 'Illustrative demo estimate' : 'Awaiting provider usage'], [BarChart3, 'Views', count(data.views)]] :
      [[BarChart3, 'Views', count(data.views)], [Clock3, 'Watch time', `${count(Math.round(data.watchSeconds / 3600))} hr`], [Database, 'Storage', bytes(data.storedBytes)], [Radio, 'Delivery', bytes(data.deliveredBytes)]]} />
    <div className="dashboard-split"><Chart title={admin ? 'Storage over time' : 'Daily views'} series={data.series} dataKey={admin ? 'storedBytes' : 'views'} format={admin ? bytes : count} /><Chart title="Delivery by day" series={data.series} dataKey="deliveredBytes" format={bytes} delivery /></div>
  </>}</Resource></>
}
