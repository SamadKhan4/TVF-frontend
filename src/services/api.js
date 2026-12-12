import { createAdapter } from 'tvf-data-adapter'

const adapter = createAdapter()

export const subscribe = adapter.subscribe
export const getRevision = adapter.getRevision
export const getUser = adapter.getUser
export const tickUploads = adapter.tick
export const initializeSession = () => adapter.initialize?.()
export async function request(path, options) {
  const result = await adapter.request(path, options)
  if (result.success) return result.data
  throw Object.assign(new Error(result.error.message), result.error)
}

export function queryPath(path, params) {
  const search = new URLSearchParams(Object.entries(params).filter(([, value]) => value !== '' && value != null))
  return search.size ? `${path}?${search}` : path
}
