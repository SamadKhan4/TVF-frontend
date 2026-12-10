export const GB = 1_000_000_000
export const date = (value) => value ? new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value)) : '—'
export const bytes = (value = 0) => value >= GB ? `${(value / GB).toLocaleString('en', { maximumFractionDigits: 1 })} GB` : `${(value / 1_000_000).toLocaleString('en', { maximumFractionDigits: 1 })} MB`
export const count = (value = 0) => value.toLocaleString('en')
export const duration = (seconds = 0) => {
  const minutes = Math.floor(seconds / 60)
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : minutes > 0 ? `${minutes}m` : `${seconds}s`
}
export const timecode = (seconds = 0) => {
  const whole = Math.floor(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}
export const label = (value = '') => value.replaceAll('_', ' ').replace(/^./, (first) => first.toUpperCase())
export const normalize = (value = '') => value.trim().toLowerCase()
