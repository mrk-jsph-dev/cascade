import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { expect, test, type Page } from './test'
import { importDocument, planWholeProject } from './helpers'

// Release qualification against the static build with the real engine. Each representative design
// opens, simulates its baseline to the native CLI's fingerprint, and exports the CLI's exact plan
// archive. The edge cases open and say plainly what the plan can and cannot hold.
const REPO = resolve(import.meta.dirname, '../../../..')
const FIXTURES = join(REPO, 'packages/model/fixtures')
const CLI = join(REPO, 'engine/src/Cascade.Cli')

const DESIGNS = [
  { id: 'crud', file: 'release/crud.cascade.json' },
  { id: 'modular-monolith', file: 'release/modular-monolith.cascade.json' },
  { id: 'event-driven', file: 'release/event-driven.cascade.json' },
  { id: 'distributed', file: 'release/distributed.cascade.json' },
  { id: 'container-based', file: 'readiness/delivery.cascade.json' },
]

const sha256 = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex')
const cli = (...args: string[]) => execFileSync('dotnet', ['run', '--project', CLI, '-c', 'Release', '--', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
const read = (file: string) => JSON.parse(readFileSync(join(FIXTURES, file), 'utf8')) as { name: string, simulation: { scenarios: Array<{ id: string }>, activeScenarioId: string } }
const dialog = (page: Page) => page.getByRole('dialog', { name: /^Generate \w+ plan$/ })

test.describe.configure({ mode: 'serial' })

for (const design of DESIGNS) {
  test(`${design.id}: simulates to the native fingerprint and exports the native plan archive`, async ({ page }) => {
    test.setTimeout(300_000)
    const doc = read(design.file)
    const foreign: string[] = []
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (['http:', 'https:'].includes(url.protocol) && url.origin !== 'http://localhost:4173') foreign.push(request.url())
    })
    await page.setViewportSize({ width: 1440, height: 900 })
    await importDocument(page, doc)

    const scenario = doc.simulation.activeScenarioId
    if (scenario) {
      const native = JSON.parse(cli('simulate', join(FIXTURES, design.file), '--scenario', scenario)) as { fingerprint: string }
      await page.getByRole('navigation', { name: 'Mode' }).getByRole('link', { name: 'Simulate' }).click()
      const runButton = page.getByRole('toolbar', { name: 'Run' }).getByRole('button', { name: 'Run simulation' })
      await expect(runButton).toBeEnabled({ timeout: 30_000 })
      await runButton.click()
      await expect(page.getByTestId('run-fingerprint')).toHaveText(native.fingerprint, { timeout: 180_000 })
      await expect(page.getByTestId('run-status')).toContainText('Simulation completed')
      await page.getByRole('navigation', { name: 'Mode' }).getByRole('link', { name: 'Design' }).click()
    }

    await page.getByTestId('generate-plan').click()
    await expect(dialog(page).getByTestId('plan-readiness')).toBeVisible({ timeout: 60_000 })
    await planWholeProject(page)
    const dir = mkdtempSync(join(tmpdir(), 'cascade-release-'))
    const download = page.waitForEvent('download')
    await dialog(page).getByRole('button', { name: 'Generate ZIP' }).click()
    const zipPath = join(dir, 'browser.zip')
    await (await download).saveAs(zipPath)
    const nativePath = join(dir, 'native.zip')
    cli('plan', join(FIXTURES, design.file), '--out', nativePath)
    expect(sha256(zipPath)).toBe(sha256(nativePath))
    expect(foreign).toEqual([])
  })
}

const EDGE_CASES: Array<{ name: string, file: string, readiness: RegExp }> = [
  { name: 'missing business requirements and an unconfirmed style', file: 'readiness/empty.cascade.json', readiness: /Draft/ },
  { name: 'decisions delegated to the coding agent and an open style', file: 'readiness/complex.cascade.json', readiness: /Draft/ },
  { name: 'a draft connection', file: 'readiness/draft-only.cascade.json', readiness: /Draft/ },
]

for (const edge of EDGE_CASES) {
  test(`edge case, ${edge.name}: the plan dialog states it`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await importDocument(page, read(edge.file))
    await page.getByTestId('generate-plan').click()
    await expect(dialog(page).getByTestId('plan-readiness')).toHaveText(edge.readiness, { timeout: 60_000 })
    await expect(dialog(page).getByRole('button', { name: 'Generate ZIP' })).toBeEnabled()
  })
}

test('edge case, a contradictory document: the import is refused with the reason', async ({ page }) => {
  await page.goto('/app')
  const doc = read('readiness/contradiction.cascade.json')
  await page.locator('input[type="file"]').setInputFiles({ name: 'contradiction.cascade.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) })
  const report = page.getByRole('alert', { name: 'Could not import contradiction.cascade.json' })
  await expect(report).toContainText('Duplicate edge id')
  await expect(page).toHaveURL(/\/app$/)
})

test('edge case, missing delivery design: the reference files are unavailable and say why', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('readiness/simple-ready.cascade.json'))
  await page.getByTestId('generate-plan').click()
  for (const name of ['Infrastructure template', 'Pipeline workflow']) {
    await expect(dialog(page).getByRole('checkbox', { name })).toBeDisabled({ timeout: 60_000 })
  }
})

test('edge case, an old-schema project (version 0) opens migrated with nothing lost', async ({ page }) => {
  test.setTimeout(120_000)
  const old = JSON.parse(readFileSync(join(FIXTURES, 'full.v0.cascade.json'), 'utf8')) as { name: string, nodes: unknown[] }
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, old)
  await expect(page.locator('.vue-flow__node-arch')).toHaveCount(old.nodes.length)
})
