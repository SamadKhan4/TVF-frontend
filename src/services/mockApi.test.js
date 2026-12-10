import { describe, expect, it } from 'vitest'
import { createMockApi } from './mockApi.js'
import { GB } from '../utils/format.js'

const setup = () => createMockApi({ delay: 0 })
const send = (api, path, body = {}, method = 'POST') => api.request(path, { method, body })
const role = (api, value) => send(api, '/auth/demo', { role: value })
const error = (code) => ({ success: false, error: { code, message: expect.any(String), requestId: expect.any(String) } })
const file = {
  weddingId: 'wedding-1', category: 'Full film', fileName: 'test-60gb.mp4', fileSizeBytes: 60 * GB,
  lastModified: 1, scenario: 'normal', idempotencyKey: 'test-upload',
}

describe('Phase 1 mock API', () => {
  it('scopes catalog, playback and dashboard actions to the active role', async () => {
    const api = setup()
    expect(await api.request('/weddings')).toEqual(error('UNAUTHENTICATED'))
    await role(api, 'viewer')
    expect((await api.request('/weddings')).data.items).toHaveLength(3)
    expect((await api.request('/videos')).data.items).toHaveLength(26)
    expect(await api.request('/videos/upload-film-1/play')).toEqual(error('NOT_FOUND'))
    expect(await api.request('/admin/studios')).toEqual(error('FORBIDDEN'))
    await role(api, 'studio')
    expect(await api.request('/weddings/wedding-3')).toEqual(error('NOT_FOUND'))
    await role(api, 'super_admin')
    expect(await api.request('/videos/film-1-1/play')).toEqual(error('NOT_FOUND'))
    expect((await api.request('/admin/weddings')).data.items[0]).not.toHaveProperty('cover')
  })

  it('creates, edits, publishes and deletes a collection', async () => {
    const api = setup()
    await role(api, 'studio')
    const created = await send(api, '/weddings', { title: 'The story', coupleNames: 'Tara & Sam', eventDate: '2026-11-08' })
    const path = `/weddings/${created.data.id}`
    expect(created.data.status).toBe('draft')
    expect((await send(api, path, { location: 'Delhi' }, 'PATCH')).data.location).toBe('Delhi')
    expect((await send(api, path + '/publish')).data.status).toBe('published')
    expect((await send(api, path + '/unpublish')).data.status).toBe('draft')
    await send(api, path, {}, 'DELETE')
    expect(await api.request(path)).toEqual(error('NOT_FOUND'))
  })

  it('records resumable watch history and saves or removes films', async () => {
    const api = setup()
    await role(api, 'viewer')
    const filmId = 'film-1-2'
    await send(api, '/watchlist', { videoId: filmId })
    await send(api, '/watchlist', { videoId: filmId })
    expect((await api.request('/watchlist')).data.items.filter((film) => film.videoId === filmId)).toHaveLength(1)
    await send(api, `/history/${filmId}`, { lastPositionSeconds: 240 }, 'PUT')
    expect((await api.request(`/videos/${filmId}/play`)).data.resumeAtSeconds).toBe(240)
    await send(api, `/history/${filmId}`, {}, 'DELETE')
    await send(api, `/watchlist/${filmId}`, {}, 'DELETE')
    expect((await api.request(`/videos/${filmId}/play`)).data.resumeAtSeconds).toBe(0)
    expect((await api.request('/watchlist')).data.items.some((film) => film.videoId === filmId)).toBe(false)
  })

  it('rejects expired invites and handles accept, replay and revocation', async () => {
    const api = setup()
    expect(await send(api, '/invitations/accept', { token: 'demo-expired' })).toEqual(error('INVALID_TOKEN'))
    await role(api, 'studio')
    const invite = (await send(api, '/weddings/wedding-1/invitations', { email: 'fictional@example.test' })).data
    await send(api, '/auth/logout')
    expect(await send(api, '/invitations/accept', { token: invite.token, email: 'other@example.test' })).toEqual(error('FORBIDDEN'))
    const accepted = (await send(api, '/invitations/accept', { token: invite.token, email: invite.email })).data
    expect((await api.request('/weddings')).data.items).toHaveLength(1)
    expect(await send(api, '/invitations/accept', { token: invite.token })).toEqual(error('INVALID_TOKEN'))
    await role(api, 'studio')
    await send(api, `/weddings/wedding-1/access/${accepted.user.id}`, {}, 'DELETE')
    expect((await api.request('/weddings/wedding-1/access')).data.items.some((viewer) => viewer.id === accepted.user.id)).toBe(false)
    const pending = (await send(api, '/weddings/wedding-1/invitations', { email: 'other@example.test' })).data
    await send(api, `/invitations/${pending.id}`, {}, 'DELETE')
    expect((await api.request(`/invitations/preview/${pending.token}`)).data.status).toBe('revoked')
  })

  it('reserves and releases quota and handles duplicate upload initialization', async () => {
    const api = setup()
    await role(api, 'studio')
    const before = (await api.request('/studio/me')).data
    const created = (await send(api, '/videos/init-upload', file)).data
    expect((await send(api, '/videos/init-upload', file)).data.uploadSessionId).toBe(created.uploadSessionId)
    expect(await send(api, '/videos/init-upload', { ...file, idempotencyKey: 'new' })).toEqual(error('DUPLICATE'))
    expect((await api.request('/studio/me')).data.reservedBytes).toBe(before.reservedBytes + file.fileSizeBytes)
    await send(api, `/uploads/${created.uploadSessionId}/cancel`)
    expect((await api.request('/studio/me')).data.reservedBytes).toBe(before.reservedBytes)
    expect(await send(api, '/videos/init-upload', { ...file, fileSizeBytes: 61 * GB, idempotencyKey: 'large' })).toEqual(error('FILE_LIMIT'))
  })

  it.each(['network', 'expired', 'encoding'])('recovers the same upload after %s failure', async (scenario) => {
    const api = setup()
    await role(api, 'studio')
    const { videoId, uploadSessionId, upload } = (await send(api, '/videos/init-upload', { ...file, scenario })).data
    const path = `/uploads/${uploadSessionId}`
    await send(api, path + '/pause')
    expect((await api.request(path)).data.status).toBe('paused')
    const resumed = (await send(api, path + '/resume')).data
    const start = Math.max(upload.updatedAt, resumed.updatedAt)
    api.tick(start + 20000)
    if (scenario === 'encoding') {
      expect((await api.request(path)).data.status).toBe('processing')
      api.tick(start + 24000)
    }
    expect((await api.request(path)).data.status).toBe('failed')
    const retry = (await send(api, path + (scenario === 'expired' ? '/refresh' : '/retry'))).data
    api.tick(retry.updatedAt + 20000)
    api.tick(retry.updatedAt + 24000)
    expect((await api.request(path)).data).toMatchObject({ videoId, status: 'ready', progress: 100 })
    expect((await api.request(`/videos/${videoId}/status`)).data.status).toBe('ready')
  })

  it('paginates results and audits admin account and quota changes', async () => {
    const api = setup()
    await role(api, 'super_admin')
    const studios = (await api.request('/admin/studios?status=active&limit=1&page=2')).data
    expect(studios.pagination).toEqual({ limit: 1, page: 2, total: 2 })
    expect(await send(api, '/admin/studios/studio-1', { quotaBytes: 1 }, 'PATCH')).toEqual(error('VALIDATION'))
    expect((await send(api, '/admin/studios/studio-1', { quotaBytes: 500 * GB }, 'PATCH')).data.quotaBytes).toBe(500 * GB)
    await send(api, '/admin/studios/studio-2', { status: 'suspended' }, 'PATCH')
    expect((await api.request('/admin/audit-logs?q=studio.suspended')).data.items).toHaveLength(1)
    await role(api, 'viewer')
    expect((await api.request('/weddings')).data.items).toHaveLength(2)
  })
})
