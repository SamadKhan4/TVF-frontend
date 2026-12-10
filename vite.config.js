import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const { VITE_DATA_MODE } = loadEnv(mode, process.cwd(), 'VITE_')
  if (mode === 'demo' && process.env.VERCEL_ENV === 'production') {
    throw new Error('Demo builds are disabled in Vercel Production.')
  }
  if (mode !== 'demo' && VITE_DATA_MODE === 'mock') {
    throw new Error('Mock mode is only available with --mode demo.')
  }
  if (mode === 'demo' && VITE_DATA_MODE && VITE_DATA_MODE !== 'mock') {
    throw new Error('Demo mode requires VITE_DATA_MODE=mock.')
  }
  return {
    plugins: [react(), tailwindcss()],
    publicDir: mode === 'demo' ? 'public' : false,
    build: { outDir: mode === 'demo' ? 'dist-demo' : 'dist' },
  }
})
