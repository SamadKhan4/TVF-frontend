import { apiBaseUrl } from '../app/runtime.js'

const authOperations = new Set([
  '/auth/login', '/auth/logout', '/auth/refresh', '/auth/register', '/auth/forgot-password', '/auth/reset-password', '/auth/verify-email',
])
const sessionOperations = new Set(['/auth/login', '/auth/logout', '/invitations/accept'])

const failure = (code, message) => ({ success: false, error: { code, message } })

export function createAdapter() {
  const listeners = new Set()
  let user = null
  let accessToken = ''
  let revision = 0
  let queue = Promise.resolve()
  let refreshInFlight
  let initialized

  function publish() {
    revision += 1
    listeners.forEach((listener) => listener())
  }
  function setSession(data) {
    const nextUser = data?.user || null
    const changed = JSON.stringify(nextUser) !== JSON.stringify(user)
    user = nextUser
    accessToken = data?.accessToken || ''
    if (changed) publish()
  }
  function withSessionLock(task) {
    const pending = queue.then(() => navigator.locks ? navigator.locks.request('tvf-session', task) : task())
    queue = pending.catch(() => {})
    return pending
  }
  async function send(path, { method = 'GET', body } = {}, authorized = true) {
    const headers = new Headers({ Accept: 'application/json' })
    if (authorized && accessToken) headers.set('Authorization', 'Bearer ' + accessToken)
    if (body !== undefined) headers.set('Content-Type', 'application/json')
    try {
      const response = await fetch(apiBaseUrl + path, {
        method, credentials: 'include', headers, referrerPolicy: 'origin', signal: AbortSignal.timeout(10000),
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      })
      const payload = await response.json().catch(() => null)
      if (payload?.success === true && response.ok) return payload
      if (payload?.success === false && typeof payload.error?.message === 'string') return { ...payload, status: response.status }
      return { ...failure('API_ERROR', 'TVF could not complete this request.'), status: response.status }
    } catch {
      return failure('NETWORK_ERROR', 'TVF could not reach the application service.')
    }
  }
  function refresh(stale = null) {
    if (stale !== null && accessToken && stale !== accessToken) return Promise.resolve(true)
    if (!refreshInFlight) refreshInFlight = withSessionLock(async () => {
      if (stale !== null && accessToken && stale !== accessToken) return true
      const path = stale === null ? '/auth/refresh?optional=1' : '/auth/refresh'
      const result = await send(path, { method: 'POST' }, false)
      if (result.success) setSession(result.data)
      else if (result.status === 401) setSession(null)
      return result.success && Boolean(accessToken)
    }).finally(() => { refreshInFlight = null })
    return refreshInFlight
  }
  async function perform(path, options) {
    const result = await send(path, options)
    if (!result.success) return result
    const data = result.data
    if (data?.accessToken) {
      setSession(data)
      return { success: true, data: path === '/auth/login' ? data.user : { weddingId: data.weddingId, user: data.user } }
    }
    if (path === '/auth/logout') setSession(null)
    if (path === '/auth/me' && options?.method === 'PATCH') user = data
    if (options?.method && options.method !== 'GET') publish()
    return result
  }
  return {
    getRevision: () => revision,
    getUser: () => user,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    initialize() {
      initialized ||= refresh()
      return initialized
    },
    tick() {},
    async request(path, options) {
      const route = path.split('?')[0]
      const stale = accessToken
      const run = () => perform(path, options)
      const execute = () => sessionOperations.has(route) ? withSessionLock(run) : run()
      const result = await execute()
      if (result.status === 401 && !authOperations.has(route) && (stale || user) && await refresh(stale)) return execute()
      return result
    },
  }
}
