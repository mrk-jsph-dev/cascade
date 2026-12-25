import { availableParallelism } from 'node:os'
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

const PERFORMANCE = /@performance/
const part = process.env.CASCADE_E2E_PART

// Playwright empties its output folder when a run starts, so each kind of run has its own: the
// performance part would otherwise delete the traces and screenshots of failed ordinary tests.
const outputDir = `test-results/${visual ? 'visual' : productionBudgets ? 'budgets' : part ?? 'all'}`

export default defineConfig({
  testDir: './tests',
  outputDir,
  timeout: 180_000,
  // scripts/run-e2e.mjs runs the tests tagged @performance on their own, one at a time: a browser
  // running beside them would take CPU time from the frame rates and durations they measure.
  // Ordinary tests use two workers on GitHub's runners, where a browser without a GPU also draws on
  // the CPU, and so do screenshot comparisons in any CI environment. Other browser tests in another
  // CI environment, such as a local container, use one worker per processor.
  workers: part === 'performance' ? 1 : !process.env.CI ? undefined : visual || process.env.GITHUB_ACTIONS ? 2 : availableParallelism(),
  grep: part === 'performance' ? PERFORMANCE : undefined,
  grepInvert: part === 'ordinary' ? PERFORMANCE : undefined,
  reporter: [['list'], ['./tests/navigationReporter.ts']],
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
        // With four workers on four processors and no GPU, WebKit's tests take twice as long each and
        // some of its pages crash, so on CI it keeps two.
        { name: 'webkit', testMatch: browserSpecs, workers: process.env.CI ? 2 : undefined, use: { ...devices['Desktop Safari'] } },
      ],
})
