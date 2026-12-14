import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

export default defineConfig(({ mode }) => {
  const { VITE_DATA_MODE, VITE_API_BASE_URL } = loadEnv(mode, process.cwd(), 'VITE_')
  const useDemo = mode === 'demo' || mode === 'client-review'
  if (mode === 'demo' && process.env.VERCEL_ENV === 'production') {
    throw new Error('Vercel Production needs the explicit client-review build mode to serve demo data.')
  }
  if (!useDemo && VITE_DATA_MODE && VITE_DATA_MODE !== 'real') {
    throw new Error('API builds require VITE_DATA_MODE=real.')
  }
  if (useDemo && VITE_DATA_MODE && VITE_DATA_MODE !== 'mock') {
    throw new Error('Demo and client review builds require VITE_DATA_MODE=mock.')
  }
  if (!useDemo && VITE_API_BASE_URL) {
    const url = URL.parse(VITE_API_BASE_URL)
    if (!url || !['https:', ...(mode === 'api' ? ['http:'] : [])].includes(url.protocol) || url.pathname !== '/api/v1' || url.username || url.password || url.search || url.hash) {
      throw new Error('VITE_API_BASE_URL must be an API origin followed by /api/v1. Use HTTPS for deployment.')
    }
  }
  return {
    plugins: [react(), tailwindcss()],
    // Concurrent demo and API servers must not replace each other's optimized React modules.
    cacheDir: `node_modules/.vite/${mode}`,
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: { 'tvf-data-adapter': fileURLToPath(new URL(useDemo ? './src/services/demoAdapter.js' : './src/services/httpApi.js', import.meta.url)) },
    },
    publicDir: useDemo ? 'public' : false,
    build: { outDir: mode === 'demo' ? 'dist-demo' : 'dist' },
  }
})
