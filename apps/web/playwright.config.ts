import { defineConfig, devices } from '@playwright/test'

// Browser tests run against the static build in .output/public, served with the generated
// staticwebapp.config.json rules. Build it with CASCADE_DEV_PAGES=1 so the /dev benchmark pages exist.
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 180_000,
  // CI runners have 2 vCPUs. Parallel browsers would compete for CPU and distort the frame-time and
  // throughput measurements, so tests run one at a time there.
  workers: process.env.CI ? 1 : undefined,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173' },
  webServer: {
    command: 'node scripts/serve-static.mjs .output/public',
    env: { CASCADE_DEV_PAGES: '1' },
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
})
