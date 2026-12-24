import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, test } from './test'
import type { EngineBenchmarkResults } from '../../app/types/benchmarks'

// Reference value produced by the native host from the same engine code:
//   dotnet run --project engine/src/Cascade.Cli -- bench-sim --seed 42   → fingerprint
// Equality proves the WebAssembly build reproduces native results bit-for-bit. Plan archives are
// compared with the native CLI byte for byte in plan-package.spec.ts and delivery.spec.ts.
const NATIVE_FINGERPRINT = 'd47c8a8506eef9f4'
const MAX_MESSAGE_BYTES = 1024 * 1024

test('engine runs in a worker, matches native results, and meets budgets', { tag: '@performance' }, async ({ page, browserName }) => {
  const foreignRequests: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== 'http://localhost:4173') foreignRequests.push(request.url())
  })

  await page.goto('/dev/engine-bench')
  await page.waitForFunction(() => window.__engineBench?.complete === true, null, { timeout: 170_000 })
  const results = await page.evaluate(() => window.__engineBench) as EngineBenchmarkResults

  mkdirSync('test-results/benchmarks', { recursive: true })
  writeFileSync(`test-results/benchmarks/engine-${browserName}.json`, JSON.stringify(results, null, 2))

  expect(results.error).toBeUndefined()
  expect(foreignRequests).toEqual([])
  expect(results.binary?.fingerprint).toBe(NATIVE_FINGERPRINT)
  expect(results.json?.fingerprint).toBe(NATIVE_FINGERPRINT)
  expect(results.binary?.maxBatchBytes).toBeLessThanOrEqual(MAX_MESSAGE_BYTES)
  expect(results.initMs).toBeLessThanOrEqual(2500)
  expect(results.cancelLatencyMs).toBeLessThan(200)

  // Validation and the plan preview cover the whole model whatever page is open; the 2× and 3×
  // documents are above the limits, so their times are recorded rather than budgeted.
  expect(results.documents?.map(d => [d.scale, d.nodes, d.edges, d.pages])).toEqual([[1, 100, 300, 20], [2, 200, 600, 20], [3, 300, 900, 20]])
  for (const d of results.documents ?? []) {
    test.info().annotations.push({ type: 'document', description: `${d.scale}×: validate ${d.validateMs} ms, plan preview ${d.planPreviewMs} ms` })
  }
})
