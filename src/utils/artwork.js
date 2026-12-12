const art = import.meta.glob('../assets/art/*.webp', { eager: true, query: '?url', import: 'default' })
export const artSource = (key) => art[`../assets${key || '/art/hero.webp'}`] || art['../assets/art/hero.webp']
