import { defineConfig, devices } from '@playwright/test'

// Browser tests run against the static build in .output/public, served with the generated
// staticwebapp.config.json rules. Build it with CASCADE_DEV_PAGES=1 so the /dev pages exist.
//
// Projects:
//   chromium, firefox, webkit  functional, accessibility and benchmark tests (tests/e2e)
//   visual                     screenshot comparisons (tests/visual), only with VISUAL=1, because
//                              baselines are valid only inside the Playwright Linux image
const visual = process.env.VISUAL === '1'

const productionBudgets = process.env.CASCADE_PRODUCTION_BUDGETS === '1'
const browserSpecs = productionBudgets ? 'production/**/*.spec.ts' : 'e2e/**/*.spec.ts'

export default defineConfig({
  testDir: './tests',
  timeout: 180_000,
  // CI runners have 2 vCPUs. Parallel browsers would compete for CPU and distort the frame-time and
  // throughput measurements, so tests run one at a time there.
  workers: process.env.CI ? 1 : undefined,
  reporter: [['list']],
  snapshotPathTemplate: '{testDir}/visual/__screenshots__/{arg}{ext}',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.002 } },
  use: { baseURL: 'http://localhost:4173' },
  webServer: {
    command: 'node scripts/serve-static.mjs .output/public',
    env: { CASCADE_DEV_PAGES: productionBudgets ? '0' : '1' },
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
  },
  projects: visual
    ? [{ name: 'visual', testMatch: 'visual/**/*.spec.ts', use: { ...devices['Desktop Chrome'] } }]
    : [
        { name: 'chromium', testMatch: browserSpecs, use: { ...devices['Desktop Chrome'] } },
        { name: 'firefox', testMatch: browserSpecs, use: { ...devices['Desktop Firefox'] } },
        { name: 'webkit', testMatch: browserSpecs, use: { ...devices['Desktop Safari'] } },
      ],
})
