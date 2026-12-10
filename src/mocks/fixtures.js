import { GB } from '../utils/format.js'

export const shortsCategory = 'Shorts'
export const highlightsCategory = 'Highlights'
export const categories = ['Teaser', 'Pre-wedding', 'Haldi', 'Mehndi', 'Sangeet', 'Ceremony', 'Reception', 'Full film', shortsCategory, highlightsCategory]
export const artwork = ['Palace courtyard', 'Mehndi details', 'Sangeet evening', 'Haldi celebration', 'Wedding ceremony', 'Rooftop sunset'].map((name, index) => ({ name, src: `/art/film-${index + 1}.webp` }))
export const demoAccounts = [
  { id: 'viewer-1', name: 'Meera Kapoor', email: 'viewer@tvf.test', role: 'viewer' },
  { id: 'studio-owner-1', name: 'Anaya Sharma', email: 'studio@tvf.test', role: 'studio', studioId: 'studio-1' },
  { id: 'admin-1', name: 'Ishaan Rao', email: 'admin@tvf.test', role: 'super_admin' },
]
export const demoPassword = 'TVFDemo!'
export const demoClips = {
  landscape: { playbackUrl: '/media/tvf-reel.mp4', lowResolutionUrl: '/media/tvf-reel-240.mp4' },
  portrait: { playbackUrl: '/media/tvf-shorts.mp4', lowResolutionUrl: '/media/tvf-shorts-240.mp4' },
}
export const demoClipDuration = 24

const studioNames = ['Phoax Studio', 'Ivory House Films', 'Marigold Motion']
const weddingDetails = [
  ['Aarav & Meera', 'A promise in Jaipur', 'Jaipur, India', '2026-11-22', '/art/hero.webp', 'Under a canopy of flowers and fairy lights, Aarav and Meera began their next chapter in the heart of Jaipur.'],
  ['Riya & Kabir', 'Letters from Udaipur', 'Udaipur, India', '2026-10-18', artwork[5].src, 'Lakeside vows, late-night dancing, and a weekend with their favorite people.'],
  ['Anika & Vihaan', 'Always, in Goa', 'Goa, India', '2026-09-26', artwork[0].src, 'A seaside weekend filled with family, color, and a golden-hour ceremony.'],
]
const filmTitles = [
  ['The Wedding Trailer', 'Before the Vows', 'A Day in Yellow', 'Mehndi Memories', 'Under the Lights', 'The Wedding Ceremony', 'The Reception', 'The Wedding Film'],
  ['Letters from Udaipur', 'A Lakeside Mehndi', 'A Night to Remember', 'The Lakeside Ceremony', 'Riya & Kabir: The Film'],
  ['Always, in Goa', 'A Morning in Marigold', 'Vows by the Sea', 'The Wedding Reception'],
]
const categoryIndices = [[0, 1, 2, 3, 4, 5, 6, 7], [0, 3, 4, 5, 7], [0, 2, 5, 6]]
const artIndices = [[5, 0, 3, 1, 2, 4, 5, 0], [5, 1, 5, 0, 4], [0, 3, 5, 2]]
const durations = [151, 789, 1421, 2324, 3452, 5268, 4185, 8460]
const editTitles = [
  ['A Spin Under the Lights', 'The First Look', 'Jaipur Wedding Highlights'],
  ['Fresh Henna', 'Beneath the Flowers', 'Udaipur Wedding Highlights'],
  ['Marigold Moments', 'A Sunset Together', 'Goa Wedding Highlights'],
]
const editArt = [[2, 0, 4], [1, 4, 2], [3, 5, 0]]
const viewers = ['Rohan Kapoor', 'Asha Sethi', 'Dev Patel', 'Ira Joshi', 'Naina Shah', 'Rishi Mehta', 'Tara Singh']

export function makeFixtures() {
  const studios = studioNames.map((name, index) => ({
    id: `studio-${index + 1}`, name, status: index === 2 ? 'suspended' : 'active',
    quotaBytes: [400, 300, 200][index] * GB,
    branding: '', emailNotifications: true,
  }))
  const users = [
    ...demoAccounts,
    ...viewers.map((name, index) => ({ id: `viewer-${index + 2}`, name, email: `${name.toLowerCase().replace(' ', '.')}@example.test`, role: 'viewer' })),
    ...studios.slice(1).map((studio, index) => ({ id: `studio-owner-${index + 2}`, name: studio.name + ' owner', email: `studio${index + 2}@example.test`, role: 'studio', studioId: studio.id })),
  ].map((user) => ({ ...user, status: 'active', showProgress: true }))
  const weddings = weddingDetails.map(([coupleNames, title, location, eventDate, cover, description], index) => ({
    id: `wedding-${index + 1}`, studioId: index === 2 ? 'studio-2' : 'studio-1',
    coupleNames, title, location, eventDate, cover, description,
    categories: [...categories], visibility: 'private', status: 'published',
  }))
  const videos = filmTitles.flatMap((films, weddingIndex) => films.map((title, index) => {
    const categoryIndex = categoryIndices[weddingIndex][index]
    return {
      id: `film-${weddingIndex + 1}-${index + 1}`,
      weddingId: weddings[weddingIndex].id, studioId: weddings[weddingIndex].studioId,
      title, category: categories[categoryIndex], durationSeconds: durations[categoryIndex],
      sizeBytes: (categoryIndex === 7 ? 60 : categoryIndex + 0.75) * GB,
      thumbnail: artwork[artIndices[weddingIndex][index]].src,
      description: `A chapter from ${weddings[weddingIndex].coupleNames}’s wedding collection.`,
      sortOrder: index + 1, status: 'ready', published: true,
      createdAt: new Date(Date.UTC(2026, 10 - weddingIndex, 23 + index)).toISOString(),
    }
  }))
  const extraVideos = ['paused', 'processing', 'failed'].map((status, index) => ({
    ...videos[7], id: `upload-film-${index + 1}`, status, published: false, durationSeconds: 0,
    title: ['Ceremony Master', 'Reception Extended', 'Sangeet Archive'][index],
    sizeBytes: [60, 18, 12][index] * GB, sortOrder: 20 + index,
  }))
  const edits = weddings.flatMap((wedding, weddingIndex) => editTitles[weddingIndex].map((title, index) => {
    const short = index < 2
    return {
      id: `edit-${weddingIndex + 1}-${index + 1}`, weddingId: wedding.id, studioId: wedding.studioId,
      title, category: short ? shortsCategory : highlightsCategory,
      durationSeconds: short ? [24, 42][index] : [278, 246, 224][weddingIndex],
      sizeBytes: short ? 35_000_000 : 340_000_000, thumbnail: artwork[editArt[weddingIndex][index]].src,
      description: short ? `A quick moment from ${wedding.coupleNames}’s wedding.` : `A curated cut of ${wedding.coupleNames}’s wedding day.`,
      sortOrder: filmTitles[weddingIndex].length + index + 1, status: 'ready', published: true,
      createdAt: new Date(Date.UTC(2026, 11, 8 - weddingIndex, index)).toISOString(),
    }
  }))
  const uploads = extraVideos.map((film, index) => ({
    id: `upload-${index + 1}`, videoId: film.id, studioId: film.studioId, weddingId: film.weddingId,
    fileName: film.title.toLowerCase().replaceAll(' ', '-') + '.mp4',
    fileSizeBytes: film.sizeBytes, category: film.category, status: film.status, scenario: 'normal',
    progress: [36, 100, 54][index], updatedAt: Date.now(), lastModified: 0,
    error: index === 2 ? 'Simulated network interruption' : '',
  }))
  const access = [...weddings.map((wedding) => ({ weddingId: wedding.id, userId: 'viewer-1' })), ...viewers.map((_, index) => ({
    weddingId: weddings[index % 3].id, userId: `viewer-${index + 2}`,
  }))]
  const invitations = [
    { id: 'invitation-1', weddingId: 'wedding-1', studioId: 'studio-1', email: 'rohan.kapoor@example.test', token: 'demo-wedding', status: 'pending', expiresAt: new Date(Date.now() + 7 * 86400000).toISOString() },
    { id: 'invitation-2', weddingId: 'wedding-2', studioId: 'studio-1', email: 'asha.sethi@example.test', token: 'demo-expired', status: 'pending', expiresAt: '2020-01-01T00:00:00Z' },
    { id: 'invitation-3', weddingId: 'wedding-1', studioId: 'studio-1', email: 'tara.singh@example.test', token: 'demo-revoked', status: 'revoked', expiresAt: '2027-01-01T00:00:00Z' },
  ]
  const history = [videos[7], videos[9], videos[4]].map((film, index) => ({
    videoId: film.id, userId: 'viewer-1', lastPositionSeconds: Math.floor(film.durationSeconds * [0.43, 0.69, 0.23][index]),
    durationSeconds: film.durationSeconds, completed: false, lastWatchedAt: new Date(Date.now() - index * 86400000).toISOString(),
  }))
  const usage = studios.flatMap((studio, index) => Array.from({ length: 30 }, (_, day) => {
    const views = 13 + (day * 17 + index * 19) % 70 + day
    return { studioId: studio.id, period: new Date(Date.now() - (29 - day) * 86400000).toISOString(), views, watchSeconds: views * (912 + day * 10), deliveredBytes: (views + day) * 0.4 * GB, storedBytes: (index * 12 + day * 3 + 15) * GB }
  }))
  return {
    studios, users, weddings, videos: [...videos, ...edits, ...extraVideos], uploads, access, invitations, history, usage,
    watchlist: [{ userId: 'viewer-1', videoId: 'film-1-1', createdAt: '2026-12-01T08:00:00Z' }],
    audit: [
      { id: 'audit-1', action: 'wedding.publish', actorId: 'studio-owner-1', studioId: 'studio-1', targetId: 'wedding-1', outcome: 'success', timestamp: '2026-12-08T11:30:00Z' },
      { id: 'audit-2', action: 'studio.suspend', actorId: 'admin-1', studioId: 'studio-3', targetId: 'studio-3', outcome: 'success', timestamp: '2026-12-07T10:00:00Z' },
      { id: 'audit-3', action: 'video.processing_failed', actorId: 'studio-owner-1', studioId: 'studio-1', targetId: 'upload-film-3', outcome: 'failed', timestamp: '2026-12-06T10:00:00Z' },
    ],
    settings: { maxVideoBytes: 60 * GB, signupEnabled: true, maintenance: false },
  }
}
