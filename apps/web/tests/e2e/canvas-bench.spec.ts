import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { CanvasBenchmarkResults } from '../../app/types/benchmarks'

const MIN_FPS = 50

// Headless browsers composite without a GPU, so frame rates are a lower bound for real devices.
// On CI's 2-vCPU Linux runners, WebKit and Firefox rasterize in software and measure far below
// what Safari or Firefox reach on desktop hardware (WebKit: ~16 fps on CI vs 60 fps on macOS).
// The budget is therefore enforced for every browser locally, but only for Chromium on CI;
// other CI browsers still record their numbers as test annotations.
test('100 nodes / 300 edges with particle overlay sustain 50 fps', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/dev/canvas-bench')
  await page.waitForFunction(() => window.__canvasBench?.complete === true, null, { timeout: 60_000 })
  const results = await page.evaluate(() => window.__canvasBench) as CanvasBenchmarkResults

  mkdirSync('test-results/benchmarks', { recursive: true })
  writeFileSync(`test-results/benchmarks/canvas-${browserName}.json`, JSON.stringify(results, null, 2))

  expect(results.error).toBeUndefined()
  expect(await page.locator('.vue-flow__node').count()).toBeGreaterThan(0)

  const enforceBudget = !process.env.CI || browserName === 'chromium'
  for (const phase of results.phases) {
    test.info().annotations.push({ type: 'fps', description: `${phase.phase}: ${phase.fps} fps (p95 ${phase.p95FrameMs} ms)` })
    if (enforceBudget) expect(phase.fps, phase.phase).toBeGreaterThanOrEqual(MIN_FPS)
  }
})

// Pages keep each canvas within the limits (only the open page renders), so the multiples are
// recorded, not held to the frame budget: they show the headroom above what one page can hold.
for (const scale of [2, 3]) {
  test(`${scale}× the limits (${100 * scale} nodes / ${300 * scale} edges): frame rates recorded`, async ({ page, browserName }) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width: 1600, height: 900 })
    await page.goto(`/dev/canvas-bench?scale=${scale}`)
    await page.waitForFunction(() => window.__canvasBench?.complete === true, null, { timeout: 80_000 })
    const results = await page.evaluate(() => window.__canvasBench) as CanvasBenchmarkResults
    mkdirSync('test-results/benchmarks', { recursive: true })
    writeFileSync(`test-results/benchmarks/canvas-${browserName}-${scale}x.json`, JSON.stringify(results, null, 2))
    expect(results.error).toBeUndefined()
    expect(results.scale).toBe(scale)
    for (const phase of results.phases) {
      test.info().annotations.push({ type: 'fps', description: `${scale}× ${phase.phase}: ${phase.fps} fps (p95 ${phase.p95FrameMs} ms)` })
      expect(phase.frames).toBeGreaterThan(0)
    }
  })
}
