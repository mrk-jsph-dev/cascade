import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { CanvasBenchmarkResults } from '../../app/types/benchmarks'

// Headless browsers composite without a GPU, so measured frame rates are a lower bound
// for real devices.
test('100 nodes / 300 edges with particle overlay sustain 50 fps', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/dev/canvas-bench')
  await page.waitForFunction(() => window.__canvasBench?.complete === true, null, { timeout: 60_000 })
  const results = await page.evaluate(() => window.__canvasBench) as CanvasBenchmarkResults

  mkdirSync('test-results/benchmarks', { recursive: true })
  writeFileSync(`test-results/benchmarks/canvas-${browserName}.json`, JSON.stringify(results, null, 2))

  expect(results.error).toBeUndefined()
  expect(await page.locator('.vue-flow__node').count()).toBeGreaterThan(0)
  for (const phase of results.phases) expect(phase.fps, phase.phase).toBeGreaterThanOrEqual(50)
})
