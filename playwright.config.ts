import { defineConfig } from '@playwright/test'

// Runs against the real production build. PLAYWRIGHT_CHANNEL can point at an installed Chrome.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4321',
    browserName: 'chromium',
    channel: process.env.PLAYWRIGHT_CHANNEL,
    actionTimeout: 7000,
    trace: 'retain-on-failure',
  },
  webServer: { command: 'npm run build && npm run preview', url: 'http://localhost:4321', reuseExistingServer: false },
})
