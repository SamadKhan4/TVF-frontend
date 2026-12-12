import { build } from 'vite'

const environment = process.env.VERCEL_ENV
let mode = 'production'
if (environment === 'preview' && !process.env.VITE_API_BASE_URL) mode = 'demo'
if (environment === 'production' && process.argv.includes('--client-review')) mode = 'client-review'
await build({ mode, build: { outDir: 'dist' } })
