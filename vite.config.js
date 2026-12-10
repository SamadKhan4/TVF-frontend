import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const { VITE_DATA_MODE } = loadEnv(mode, process.cwd(), 'VITE_')
  const useDemo = mode === 'demo' || mode === 'client-review'
  if (mode === 'demo' && process.env.VERCEL_ENV === 'production') {
    throw new Error('Vercel Production needs the explicit client-review build mode to serve demo data.')
  }
  if (!useDemo && VITE_DATA_MODE === 'mock') {
    throw new Error('Mock data is only available for demo and client review builds.')
  }
  if (useDemo && VITE_DATA_MODE && VITE_DATA_MODE !== 'mock') {
    throw new Error('Demo and client review builds require VITE_DATA_MODE=mock.')
  }
  return {
    plugins: [react(), tailwindcss()],
    publicDir: useDemo ? 'public' : false,
    build: { outDir: mode === 'demo' ? 'dist-demo' : 'dist' },
  }
})
