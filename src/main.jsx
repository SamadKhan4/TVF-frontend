import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import '@fontsource/instrument-serif/400.css'
import '@fontsource/instrument-serif/400-italic.css'
import './styles/styles.css'
import { apiBaseUrl, demoMode } from './app/runtime.js'

const root = createRoot(document.getElementById('root'))
if (demoMode || apiBaseUrl) {
  const { default: App } = await import('./app/App.jsx')
  root.render(<StrictMode><App /></StrictMode>)
} else {
  root.render(<main className="production-notice"><p className="eyebrow">TVF</p><h1>Private cinema</h1><p>Production access will open when the streaming service is connected.</p></main>)
}
