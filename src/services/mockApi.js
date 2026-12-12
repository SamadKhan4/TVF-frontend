import { demoAccounts, demoClips, demoClipDuration, demoPassword, makeFixtures } from '../mocks/fixtures.js'
import { artwork, categories, shortsCategory } from '../utils/catalog.js'
import { tickUpload, transitionUpload, uploadScenarios } from '../features/uploads/simulation.js'
import { normalize } from '../utils/format.js'

class ApiError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}
const fail = (code, message) => { throw new ApiError(code, message) }
const missing = () => fail('NOT_FOUND', 'This item is unavailable.')
const forbid = () => fail('FORBIDDEN', 'Your account cannot access this item.')
const byId = (items, id) => items.find((item) => item.id === id)
const omitId = (items, id) => items.filter((item) => item.id !== id)
const newId = () => crypto.randomUUID()
const nowIso = () => new Date().toISOString()

export function createMockApi({ delay = 130, settings, session } = {}) {
  const db = makeFixtures()
  const listeners = new Set()
  const passwords = new Map()
  let revision = 0
  let userId = session?.getItem('tvf.demo.role') || null

  try {
    const saved = JSON.parse(settings?.getItem('tvf.demo.library') || 'null')
    if (Array.isArray(saved?.history)) db.history = saved.history
    if (Array.isArray(saved?.watchlist)) db.watchlist = saved.watchlist
  } catch {
    // A stale demo cache can be replaced by the original fixtures.
  }

  const publish = () => {
    revision += 1
    listeners.forEach((listener) => listener())
  }
  const persist = () => settings?.setItem('tvf.demo.library', JSON.stringify({ history: db.history, watchlist: db.watchlist }))
  const getUser = () => {
    const user = byId(db.users, userId)
    return user?.status === 'active' && (user.role !== 'studio' || byId(db.studios, user.studioId)?.status === 'active') ? user : null
  }
  const auth = (role) => {
    const user = getUser()
    if (!user) fail('UNAUTHENTICATED', 'Sign in to continue.')
    if (role && user.role !== role) forbid()
    return user
  }
  const signIn = (user) => {
    if (!user || user.status !== 'active' || (user.studioId && byId(db.studios, user.studioId)?.status !== 'active')) {
      fail('INVALID_CREDENTIALS', 'The email or password is incorrect, or the account is unavailable.')
    }
    if (db.settings.maintenance && user.role !== 'super_admin') fail('UNAVAILABLE', 'Studio and viewer access is paused for maintenance.')
    userId = user.id
    if (demoAccounts.some((account) => account.id === user.id)) session?.setItem('tvf.demo.role', user.id)
    else session?.removeItem('tvf.demo.role')
    publish()
    return user
  }
  const audit = (action, targetId, studioId = getUser()?.studioId) => {
    db.audit.unshift({ id: newId(), actorId: getUser()?.id, action, targetId, studioId, outcome: 'success', timestamp: nowIso() })
  }
  const canRead = (user, wedding) => {
    if (user.role === 'studio') return wedding.studioId === user.studioId
    if (user.role !== 'viewer' || wedding.status !== 'published') return false
    return byId(db.studios, wedding.studioId)?.status === 'active' && db.access.some((grant) => grant.weddingId === wedding.id && grant.userId === user.id)
  }
  const weddingFor = (id, role) => {
    const user = auth(role)
    const wedding = byId(db.weddings, id)
    if (!wedding || !canRead(user, wedding)) missing()
    return wedding
  }
  const visibleVideos = (user) => db.videos.filter((video) => {
    const wedding = byId(db.weddings, video.weddingId)
    return wedding && canRead(user, wedding) && (user.role === 'studio' || (video.status === 'ready' && video.published))
  })
  const videoFor = (id, role) => {
    const video = byId(visibleVideos(auth(role)), id)
    if (!video) missing()
    return video
  }
  const playable = (id) => {
    const video = videoFor(id)
    if (video.status !== 'ready') fail('UNAVAILABLE', 'This film is still being prepared.')
    return video
  }
  const usageFor = (id) => ({
    usedBytes: db.videos.filter((video) => video.studioId === id && video.status === 'ready').reduce((total, video) => total + video.sizeBytes, 0),
    reservedBytes: db.uploads.filter((upload) => upload.studioId === id && !['ready', 'cancelled'].includes(upload.status)).reduce((total, upload) => total + upload.fileSizeBytes, 0),
  })
  const studioRecord = (studio) => ({ ...studio, ...usageFor(studio.id), weddingCount: db.weddings.filter((wedding) => wedding.studioId === studio.id).length })
  const weddingRecord = (wedding, videos = db.videos.filter((film) => film.published && film.status === 'ready')) => ({
    ...wedding, filmCount: videos.filter((video) => video.weddingId === wedding.id).length,
  })
  const videoRecord = (video) => ({ ...video, coupleNames: byId(db.weddings, video.weddingId)?.coupleNames, studioName: byId(db.studios, video.studioId)?.name })
  const invitationStatus = (invite) => invite.status === 'pending' && Date.parse(invite.expiresAt) <= Date.now() ? 'expired' : invite.status
  const invitationRecord = (invite) => ({ ...invite, status: invitationStatus(invite), coupleNames: byId(db.weddings, invite.weddingId)?.coupleNames })
  const inviteFor = (token) => {
    const invite = db.invitations.find((item) => item.token === token)
    if (!invite) missing()
    return invite
  }
  const list = (records, query, searchable = [], filters = []) => {
    const term = normalize(query.get('q') || '')
    const items = records.filter((item) =>
      (!term || searchable.some((key) => String(item[key] ?? '').toLowerCase().includes(term))) &&
      filters.every((key) => !query.get(key) || String(item[key]) === query.get(key)),
    )
    const limit = Math.max(1, Math.min(100, Number(query.get('limit')) || 50))
    const page = Math.max(1, Math.min(Math.max(1, Math.ceil(items.length / limit)), Number(query.get('page')) || 1))
    return { items: items.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: items.length } }
  }
  const library = () => {
    const user = auth()
    const videos = visibleVideos(user).map(videoRecord).sort((a, b) => a.sortOrder - b.sortOrder)
    const weddings = db.weddings.filter((item) => canRead(user, item)).map((wedding) => weddingRecord(wedding, videos))
    const withFilm = (item) => ({ ...item, film: byId(videos, item.videoId) })
    const own = (item) => item.userId === user.id && byId(videos, item.videoId)
    return {
      weddings, videos,
      history: db.history.filter(own).sort((a, b) => b.lastWatchedAt.localeCompare(a.lastWatchedAt)).map(withFilm),
      watchlist: db.watchlist.filter(own).map(withFilm),
    }
  }
  const uploadsFor = () => {
    const user = auth('studio')
    return db.uploads.filter((item) => item.studioId === user.studioId)
  }
  const setUpload = (upload) => {
    const current = byId(db.uploads, upload.id)
    if (current) Object.assign(current, upload)
    else db.uploads.unshift(upload)
    const video = byId(db.videos, upload.videoId)
    if (video) {
      video.status = upload.status
      if (upload.status === 'ready') video.durationSeconds ||= demoClipDuration
    }
  }
  const removeVideo = (id) => {
    db.videos = omitId(db.videos, id)
    db.uploads = db.uploads.filter((upload) => upload.videoId !== id)
    db.watchlist = db.watchlist.filter((item) => item.videoId !== id)
    db.history = db.history.filter((item) => item.videoId !== id)
    persist()
  }
  const updatePassword = (id, password) => {
    if (typeof password !== 'string' || password.length < 8) fail('VALIDATION', 'Use at least 8 characters.')
    passwords.set(id, password)
  }
  const analytics = (query, studioId) => {
    const period = query.get('period') === '7' ? 7 : 30
    const rows = db.usage.filter((row) => (!studioId || row.studioId === studioId) && Date.parse(row.period) >= Date.now() - period * 86400000)
    const grouped = new Map()
    for (const row of rows) {
      const day = row.period.slice(0, 10)
      if (!grouped.has(day)) grouped.set(day, [])
      grouped.get(day).push(row)
    }
    const sum = (rowsToSum, key) => rowsToSum.reduce((total, row) => total + row[key], 0)
    const series = Array.from(grouped, ([day, samples]) => ({
      day, views: sum(samples, 'views'), deliveredBytes: sum(samples, 'deliveredBytes'), storedBytes: sum(samples, 'storedBytes'),
    }))
    return {
      series, views: sum(rows, 'views'), watchSeconds: sum(rows, 'watchSeconds'),
      deliveredBytes: sum(rows, 'deliveredBytes'), storedBytes: series.at(-1)?.storedBytes || 0,
      estimatedCost: ((series.at(-1)?.storedBytes || 0) * 0.01 + sum(rows, 'deliveredBytes') * 0.03) / 1e9,
    }
  }
  const routes = []
  const route = (method, pattern, run) => routes.push({ method, pattern: new RegExp(`^${pattern}$`), run })
  const get = (pattern, run) => route('GET', pattern, run)
  const post = (pattern, run) => route('POST', pattern, run)
  const patch = (pattern, run) => route('PATCH', pattern, run)
  const del = (pattern, run) => route('DELETE', pattern, run)

  get('/health/(live|ready)', () => ({ status: 'ok', mode: 'demo' }))
  post('/auth/login', ({ body }) => {
    const user = db.users.find((item) => item.email === normalize(body.email))
    if (body.password !== (passwords.get(user?.id) || demoPassword)) fail('INVALID_CREDENTIALS', 'The email or password is incorrect.')
    return signIn(user)
  })
  post('/auth/demo', ({ body }) => signIn(byId(db.users, demoAccounts.find((account) => account.role === body.role)?.id)))
  post('/auth/refresh', () => auth())
  post('/auth/logout', () => {
    userId = null
    session?.removeItem('tvf.demo.role')
    return { signedOut: true }
  })
  post('/auth/register', ({ body }) => {
    if (!db.settings.signupEnabled || db.settings.maintenance) fail('UNAVAILABLE', 'Studio onboarding is paused.')
    if (db.users.some((item) => item.email === normalize(body.email))) fail('CONFLICT', 'This email is already in use.')
    const studio = { id: newId(), name: body.studioName, quotaBytes: 200e9, status: 'active', branding: '', emailNotifications: true }
    const user = { id: newId(), name: body.name, email: normalize(body.email), studioId: studio.id, role: 'studio', status: 'active', showProgress: true }
    updatePassword(user.id, body.password)
    db.studios.push(studio)
    db.users.push(user)
    return signIn(user)
  })
  post('/auth/forgot-password', () => ({ accepted: true }))
  post('/auth/reset-password', ({ body }) => {
    if (body.token !== 'demo-reset' || db.resetUsed) fail('INVALID_TOKEN', 'This reset link has expired or already been used.')
    updatePassword('viewer-1', body.password)
    db.resetUsed = true
    return { reset: true }
  })
  post('/auth/verify-email', ({ body }) => {
    if (body.token !== 'demo-verify') fail('INVALID_TOKEN', 'This verification link is invalid.')
    return { verified: true }
  })
  get('/auth/me', () => auth())
  patch('/auth/me', ({ body }) => {
    const user = auth()
    if (body.password) {
      if (body.currentPassword !== (passwords.get(user.id) || demoPassword)) fail('VALIDATION', 'The current password is incorrect.')
      updatePassword(user.id, body.password)
    }
    if (body.name) user.name = body.name
    if (typeof body.showProgress === 'boolean') user.showProgress = body.showProgress
    return user
  })

  get('/studio/me', () => studioRecord(byId(db.studios, auth('studio').studioId)))
  patch('/studio/me', ({ body }) => {
    const studio = byId(db.studios, auth('studio').studioId)
    for (const key of ['name', 'branding', 'emailNotifications']) if (body[key] !== undefined) studio[key] = body[key]
    audit('studio.update', studio.id)
    return studioRecord(studio)
  })
  get('/library', () => library())
  get('/weddings', ({ query }) => list(library().weddings, query, ['coupleNames', 'title', 'location'], ['status']))
  post('/weddings', ({ body }) => {
    const user = auth('studio')
    const wedding = { id: newId(), studioId: user.studioId, status: 'draft', ...weddingFields(body) }
    db.weddings.unshift(wedding)
    audit('wedding.create', wedding.id)
    return wedding
  })
  function weddingFields(body) {
    if (!body.coupleNames?.trim() || !body.title?.trim() || Number.isNaN(Date.parse(body.eventDate))) fail('VALIDATION', 'Enter a couple name, collection title and wedding date.')
    return { coupleNames: body.coupleNames.trim(), title: body.title.trim(), eventDate: body.eventDate, location: body.location || '',
      description: body.description || '', cover: body.cover || artwork[0].src, categories: body.categories?.filter((key) => categories.includes(key)) || [...categories], visibility: 'private',
    }
  }
  get('/weddings/([^/]+)', ({ args: [id] }) => weddingRecord(weddingFor(id), visibleVideos(auth())))
  patch('/weddings/([^/]+)', ({ args: [id], body }) => {
    const wedding = weddingFor(id, 'studio')
    Object.assign(wedding, weddingFields({ ...wedding, ...body }))
    audit('wedding.update', id)
    return wedding
  })
  del('/weddings/([^/]+)', ({ args: [id] }) => {
    weddingFor(id, 'studio')
    db.videos.filter((video) => video.weddingId === id).forEach((video) => removeVideo(video.id))
    db.weddings = omitId(db.weddings, id)
    db.access = db.access.filter((grant) => grant.weddingId !== id)
    db.invitations = db.invitations.filter((invite) => invite.weddingId !== id)
    audit('wedding.delete', id)
    return { deleted: true }
  })
  post('/weddings/([^/]+)/(publish|unpublish)', ({ args: [id, action] }) => {
    const wedding = weddingFor(id, 'studio')
    wedding.status = action === 'publish' ? 'published' : 'draft'
    audit(`wedding.${action}`, id)
    return wedding
  })
  get('/weddings/([^/]+)/videos', ({ args: [id], query }) => {
    weddingFor(id)
    return list(library().videos.filter((film) => film.weddingId === id), query, ['title'], ['category', 'status'])
  })
  get('/videos', ({ query }) => list(library().videos, query, ['title', 'coupleNames'], ['category', 'status', 'weddingId']))
  get('/videos/([^/]+)', ({ args: [id] }) => videoRecord(videoFor(id)))
  get('/videos/([^/]+)/status', ({ args: [id] }) => ({ status: videoFor(id).status }))
  patch('/videos/([^/]+)', ({ args: [id], body }) => {
    const video = videoFor(id, 'studio')
    if (!body.title?.trim() || !categories.includes(body.category)) fail('VALIDATION', 'Enter a film title and choose an event.')
    for (const key of ['title', 'description', 'category', 'thumbnail', 'sortOrder']) if (body[key] !== undefined) video[key] = body[key]
    audit('video.update', id)
    return videoRecord(video)
  })
  del('/videos/([^/]+)', ({ args: [id] }) => {
    videoFor(id, 'studio')
    removeVideo(id)
    audit('video.delete', id)
    return { deleted: true }
  })
  post('/videos/([^/]+)/(publish|unpublish)', ({ args: [id, action] }) => {
    const video = videoFor(id, 'studio')
    if (action === 'publish' && video.status !== 'ready') fail('UNAVAILABLE', 'Only a ready film can be published.')
    video.published = action === 'publish'
    audit(`video.${action}`, id)
    return videoRecord(video)
  })
  get('/videos/([^/]+)/play', ({ args: [id] }) => {
    const video = playable(id)
    const progress = db.history.find((item) => item.userId === auth().id && item.videoId === id && !item.completed)
    const orientation = video.category === shortsCategory ? 'portrait' : 'landscape'
    return {
      videoId: id, mode: 'demo', orientation, ...demoClips[orientation], expiresAt: new Date(Date.now() + 3600000).toISOString(),
      durationSeconds: video.durationSeconds, demoDurationSeconds: demoClipDuration, resumeAtSeconds: progress?.lastPositionSeconds || 0,
    }
  })
  post('/videos/init-upload', ({ body }) => {
    const studioId = auth('studio').studioId
    const wedding = weddingFor(body.weddingId, 'studio')
    if (!wedding.categories.includes(body.category)) fail('VALIDATION', 'Choose an event in this collection.')
    if (!body.fileName || !Number.isSafeInteger(body.fileSizeBytes) || body.fileSizeBytes < 1 || body.fileSizeBytes > db.settings.maxVideoBytes) {
      fail('FILE_LIMIT', 'Choose a file within the configured upload size limit.')
    }
    const existing = uploadsFor().find((item) => item.idempotencyKey && item.idempotencyKey === body.idempotencyKey)
    if (existing) return { videoId: existing.videoId, uploadSessionId: existing.id, upload: existing, mode: 'demo' }
    if (uploadsFor().some((item) => item.weddingId === wedding.id && item.fileName === body.fileName && item.fileSizeBytes === body.fileSizeBytes && item.lastModified === body.lastModified && item.status !== 'cancelled')) {
      fail('DUPLICATE', 'This file is already in the queue or film library.')
    }
    const studio = studioRecord(byId(db.studios, studioId))
    if (studio.usedBytes + studio.reservedBytes + body.fileSizeBytes > studio.quotaBytes) fail('QUOTA_EXCEEDED', 'This file exceeds your available studio storage.')
    const videoId = newId()
    db.videos.push({
      id: videoId, studioId, weddingId: wedding.id, title: body.title || body.fileName.replace(/\.[^.]+$/, ''),
      category: body.category, thumbnail: wedding.cover, description: '', durationSeconds: 0, sizeBytes: body.fileSizeBytes,
      status: 'uploading', published: false, sortOrder: db.videos.length + 1, createdAt: nowIso(),
    })
    const upload = {
      id: newId(), videoId, studioId, weddingId: wedding.id, category: body.category, fileName: body.fileName,
      fileSizeBytes: body.fileSizeBytes, lastModified: body.lastModified, status: 'uploading', progress: 0,
      updatedAt: Date.now(), scenario: Object.hasOwn(uploadScenarios, body.scenario) ? body.scenario : 'normal', idempotencyKey: body.idempotencyKey,
    }
    setUpload(upload)
    audit('upload.init', videoId)
    return { videoId, uploadSessionId: upload.id, upload, mode: 'demo' }
  })
  get('/uploads', ({ query }) => list(uploadsFor(), query, ['fileName'], ['status']))
  get('/uploads/([^/]+)', ({ args: [id] }) => byId(uploadsFor(), id) || missing())
  post('/uploads/([^/]+)/(pause|resume|retry|refresh|complete|cancel)', ({ args: [id, action] }) => {
    const upload = byId(uploadsFor(), id) || missing()
    const next = transitionUpload(upload, action, Date.now())
    if (!next) fail('INVALID_STATE', 'This action is unavailable in the current upload state.')
    setUpload(next)
    audit(`upload.${action}`, id)
    return next
  })
  post('/webhooks/bunny', () => forbid())

  get('/studio/invitations', ({ query }) => list(db.invitations.filter((invite) => invite.studioId === auth('studio').studioId).map(invitationRecord), query, ['email', 'coupleNames'], ['status', 'weddingId']))
  get('/weddings/([^/]+)/invitations', ({ args: [id], query }) => {
    weddingFor(id, 'studio')
    return list(db.invitations.filter((invite) => invite.weddingId === id).map(invitationRecord), query, ['email'], ['status'])
  })
  post('/weddings/([^/]+)/invitations', ({ args: [id], body }) => {
    const wedding = weddingFor(id, 'studio')
    const email = normalize(body.email)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('VALIDATION', 'Enter a valid viewer email.')
    if (db.invitations.some((item) => item.weddingId === id && item.email === email && invitationStatus(item) === 'pending')) fail('CONFLICT', 'This viewer already has a pending invitation.')
    const days = Math.min(30, Math.max(1, Number(body.days) || 7))
    const invite = { id: newId(), weddingId: id, studioId: wedding.studioId, email, token: newId(), status: 'pending', expiresAt: new Date(Date.now() + days * 86400000).toISOString() }
    db.invitations.unshift(invite)
    audit('invitation.create', invite.id)
    return invitationRecord(invite)
  })
  del('/invitations/([^/]+)', ({ args: [id] }) => {
    const invite = byId(db.invitations, id) || missing()
    weddingFor(invite.weddingId, 'studio')
    if (invitationStatus(invite) !== 'pending') fail('INVALID_STATE', 'Only a pending invitation can be revoked.')
    invite.status = 'revoked'
    audit('invitation.revoke', id)
    return invitationRecord(invite)
  })
  get('/invitations/preview/([^/]+)', ({ args: [token] }) => {
    const invite = inviteFor(token)
    return { status: invitationStatus(invite), coupleNames: byId(db.weddings, invite.weddingId)?.coupleNames, expiresAt: invite.expiresAt }
  })
  post('/invitations/accept', ({ body }) => {
    if (db.settings.maintenance) fail('UNAVAILABLE', 'Viewer access is paused for maintenance.')
    const invite = inviteFor(body.token)
    if (invitationStatus(invite) !== 'pending') fail('INVALID_TOKEN', 'This invitation is no longer available.')
    const wedding = byId(db.weddings, invite.weddingId)
    if (wedding?.status !== 'published' || byId(db.studios, wedding.studioId)?.status !== 'active') fail('UNAVAILABLE', 'This wedding collection is unavailable.')
    let user = getUser()
    if (!user && normalize(body.email) === invite.email) {
      user = db.users.find((item) => item.email === invite.email)
      if (!user) {
        user = { id: newId(), name: body.name || 'Invited viewer', email: invite.email, role: 'viewer', status: 'active', showProgress: true }
        db.users.push(user)
      }
    }
    if (!user || user.role !== 'viewer' || user.email !== invite.email || user.status !== 'active') forbid()
    if (!db.access.some((grant) => grant.weddingId === wedding.id && grant.userId === user.id)) db.access.push({ weddingId: wedding.id, userId: user.id })
    invite.status = 'accepted'
    signIn(user)
    return { weddingId: wedding.id, user }
  })
  get('/weddings/([^/]+)/access', ({ args: [id], query }) => {
    weddingFor(id, 'studio')
    return list(db.access.filter((grant) => grant.weddingId === id).map((grant) => byId(db.users, grant.userId)), query, ['name', 'email'])
  })
  del('/weddings/([^/]+)/access/([^/]+)', ({ args: [id, viewerId] }) => {
    weddingFor(id, 'studio')
    db.access = db.access.filter((grant) => grant.weddingId !== id || grant.userId !== viewerId)
    audit('access.revoke', viewerId)
    return { revoked: true }
  })
  get('/history', ({ query }) => list(library().history, query))
  route('PUT', '/history/([^/]+)', ({ args: [id], body }) => {
    const film = playable(id)
    const user = auth()
    const lastPositionSeconds = Math.max(0, Math.min(film.durationSeconds, Number(body.lastPositionSeconds) || 0))
    const row = {
      userId: user.id, videoId: id, lastPositionSeconds, durationSeconds: film.durationSeconds,
      completed: lastPositionSeconds >= film.durationSeconds * 0.95, lastWatchedAt: nowIso(),
    }
    db.history = [row, ...db.history.filter((item) => item.videoId !== id || item.userId !== user.id)]
    persist()
    return row
  })
  del('/history/([^/]+)', ({ args: [id] }) => {
    const user = auth()
    db.history = db.history.filter((item) => item.videoId !== id || item.userId !== user.id)
    persist()
    return { removed: true }
  })
  get('/watchlist', ({ query }) => list(library().watchlist, query))
  post('/watchlist', ({ body }) => {
    const user = auth()
    playable(body.videoId)
    const saved = db.watchlist.find((item) => item.userId === user.id && item.videoId === body.videoId)
    if (saved) return saved
    const row = { userId: user.id, videoId: body.videoId, createdAt: nowIso() }
    db.watchlist.unshift(row)
    persist()
    return row
  })
  del('/watchlist/([^/]+)', ({ args: [id] }) => {
    const user = auth()
    db.watchlist = db.watchlist.filter((item) => item.videoId !== id || item.userId !== user.id)
    persist()
    return { removed: true }
  })
  get('/search', ({ query }) => {
    const { weddings, videos } = library()
    return {
      weddings: list(query.has('category') ? [] : weddings, query, ['coupleNames', 'title', 'location']),
      videos: list(videos, query, ['title', 'coupleNames', 'category'], ['category']),
    }
  })
  get('/studio/analytics', ({ query }) => analytics(query, auth('studio').studioId))
  get('/studio/overview', ({ query }) => {
    const user = auth('studio')
    return {
      studio: studioRecord(byId(db.studios, user.studioId)), publishedFilms: visibleVideos(user).filter((film) => film.published && film.status === 'ready').length,
      analytics: analytics(query, user.studioId), activity: db.audit.filter((entry) => entry.studioId === user.studioId).slice(0, 5),
    }
  })

  get('/admin', ({ query }) => {
    auth('super_admin')
    return {
      studios: db.studios.map(studioRecord), userCount: db.users.length, weddingCount: db.weddings.length,
      failedCount: db.videos.filter((film) => film.status === 'failed').length,
      analytics: analytics(query), activity: db.audit.slice(0, 6),
    }
  })
  get('/admin/studios', ({ query }) => { auth('super_admin'); return list(db.studios.map(studioRecord), query, ['name'], ['status']) })
  get('/admin/studios/([^/]+)', ({ args: [id] }) => {
    auth('super_admin')
    const studio = byId(db.studios, id) || missing()
    return { ...studioRecord(studio), accounts: db.users.filter((user) => user.studioId === id) }
  })
  patch('/admin/studios/([^/]+)', ({ args: [id], body }) => {
    auth('super_admin')
    const studio = byId(db.studios, id) || missing()
    if (body.quotaBytes !== undefined) {
      const { usedBytes, reservedBytes } = usageFor(id)
      if (!Number.isSafeInteger(body.quotaBytes) || body.quotaBytes < Math.max(1, usedBytes + reservedBytes)) fail('VALIDATION', 'Quota must cover existing and reserved storage.')
      studio.quotaBytes = body.quotaBytes
    }
    if (['active', 'suspended'].includes(body.status)) studio.status = body.status
    audit(body.status ? `studio.${body.status}` : 'studio.quota', id, id)
    return studioRecord(studio)
  })
  get('/admin/users', ({ query }) => { auth('super_admin'); return list(db.users, query, ['name', 'email'], ['role', 'status']) })
  patch('/admin/users/([^/]+)', ({ args: [id], body }) => {
    const admin = auth('super_admin')
    const user = byId(db.users, id) || missing()
    if (id === admin.id) forbid()
    if (!['active', 'suspended'].includes(body.status)) fail('VALIDATION', 'Choose a valid account status.')
    user.status = body.status
    audit(`user.${body.status}`, user.id, user.studioId)
    return user
  })
  get('/admin/weddings', ({ query }) => {
    auth('super_admin')
    return list(db.weddings.map((wedding) => {
      const { id, coupleNames, title, eventDate, status, filmCount } = weddingRecord(wedding)
      return { id, coupleNames, title, eventDate, status, filmCount, studioName: byId(db.studios, wedding.studioId)?.name }
    }), query, ['coupleNames', 'title', 'studioName'], ['status'])
  })
  get('/admin/videos', ({ query }) => {
    auth('super_admin')
    return list(db.videos.map((film) => {
      const { id, title, coupleNames, studioName, category, sizeBytes, status } = videoRecord(film)
      return { id, title, coupleNames, studioName, category, sizeBytes, status }
    }), query, ['title', 'coupleNames', 'studioName'], ['status'])
  })
  post('/admin/videos/([^/]+)/retry', ({ args: [id] }) => {
    auth('super_admin')
    const film = byId(db.videos, id) || missing()
    const upload = db.uploads.find((item) => item.videoId === id)
    const next = upload && transitionUpload(upload, 'retry', Date.now())
    if (!next) fail('INVALID_STATE', 'Only a failed demo upload can be retried.')
    setUpload(next)
    audit('video.retry', id, film.studioId)
    return { status: next.status }
  })
  del('/admin/videos/([^/]+)', ({ args: [id] }) => {
    auth('super_admin')
    const film = byId(db.videos, id) || missing()
    if (!['failed', 'cancelled'].includes(film.status)) fail('INVALID_STATE', 'Only failed or cancelled metadata can be deleted here.')
    removeVideo(id)
    audit('video.delete_failed', id, film.studioId)
    return { deleted: true }
  })
  get('/admin/analytics', ({ query }) => { auth('super_admin'); return analytics(query) })
  get('/admin/audit-logs', ({ query }) => {
    auth('super_admin')
    return list(db.audit.map((entry) => ({ ...entry, actorName: byId(db.users, entry.actorId)?.name, studioName: byId(db.studios, entry.studioId)?.name })), query, ['action', 'actorName', 'studioName', 'targetId'], ['outcome'])
  })
  get('/admin/settings', () => { auth('super_admin'); return db.settings })
  patch('/admin/settings', ({ body }) => {
    auth('super_admin')
    if (!Number.isSafeInteger(body.maxVideoBytes) || body.maxVideoBytes <= 0) fail('VALIDATION', 'Enter a positive upload size limit.')
    db.settings = { maxVideoBytes: body.maxVideoBytes, signupEnabled: Boolean(body.signupEnabled), maintenance: Boolean(body.maintenance) }
    audit('platform.settings', 'platform')
    return db.settings
  })

  return {
    getRevision: () => revision,
    getUser,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    tick(now = Date.now()) {
      const changed = db.uploads.map((upload) => [upload, tickUpload(upload, now)]).filter(([previous, next]) => previous !== next)
      if (!changed.length) return
      changed.forEach(([, upload]) => setUpload(upload))
      publish()
    },
    async request(path, { method = 'GET', body = {} } = {}) {
      const requestId = newId()
      if (delay) await new Promise((resolve) => setTimeout(resolve, delay))
      try {
        const url = new URL(path, 'https://demo.tvf.test')
        const found = routes.find((item) => item.method === method && item.pattern.test(url.pathname))
        if (!found) missing()
        const args = found.pattern.exec(url.pathname).slice(1).map(decodeURIComponent)
        const data = structuredClone(found.run({ args, body, query: url.searchParams }))
        if (method !== 'GET') publish()
        return { success: true, data }
      } catch (error) {
        if (!(error instanceof ApiError)) throw error
        return { success: false, error: { code: error.code, message: error.message, requestId } }
      }
    },
  }
}
