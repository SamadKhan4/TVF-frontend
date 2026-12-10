import { defineConfig } from '@playwright/test'

const port = 5173
const baseURL = `http://localhost:${port}`
export default defineConfig({
  testDir: './e2e',
  timeout: 45000,
  workers: 2,
  fullyParallel: true,
  use: { baseURL, channel: 'chrome', trace: 'retain-on-failure' },
  webServer: { command: `npm run dev -- --port ${port} --strictPort`, url: baseURL, reuseExistingServer: true },
})
