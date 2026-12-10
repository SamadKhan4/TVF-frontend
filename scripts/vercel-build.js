import { build } from 'vite'

const mode = process.env.VERCEL_ENV === 'preview' ? 'demo' : 'production'
await build({ mode, build: { outDir: 'dist' } })
