import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import '@fontsource/instrument-serif/400.css'
import '@fontsource/instrument-serif/400-italic.css'
import './styles/styles.css'

const root = createRoot(document.getElementById('root'))
if (import.meta.env.MODE === 'demo' || import.meta.env.MODE === 'client-review') {
  const { default: DemoApp } = await import('./app/DemoApp.jsx')
  root.render(<StrictMode><DemoApp /></StrictMode>)
} else {
  root.render(<main className="production-notice"><p className="eyebrow">TVF</p><h1>Private cinema</h1><p>Production access will open when the streaming service is connected.</p></main>)
}
