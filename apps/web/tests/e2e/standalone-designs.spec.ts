import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from './test'
import { fromMore, importDocument, openProjectSection, openSidebar, settleToasts, showParts, stageCard } from './helpers'

// A project with only cloud services, or only pipeline stages, never hears about the other parts, and
// a project with several can be planned whole or one part at a time.
const REPO = resolve(import.meta.dirname, '../../../..')
const read = (name: string) => JSON.parse(readFileSync(join(REPO, `packages/model/fixtures/readiness/${name}.cascade.json`), 'utf8'))
const dialog = (page: Page) => page.getByRole('dialog', { name: /^Generate plan$/ })
const files = (page: Page) => dialog(page).getByRole('list', { name: 'Files in the ZIP' })
const hash = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex')
/** What belongs to components, and has no place in the review or plan of a project without any. */
const FOREIGN = /architect|component|technical stack/i

async function openPlan(page: Page): Promise<void> {
  await page.getByTestId('generate-plan').click()
  await expect(dialog(page).getByTestId('plan-file-name')).toBeVisible({ timeout: 60_000 })
}

async function accessible(page: Page, part = 'body'): Promise<void> {
  await settleToasts(page)
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity).length)).toBe(0)
  const results = await new AxeBuilder({ page }).include(part).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([])
}

for (const { name, document, absent } of [
  { name: 'cloud-only', document: 'cloud-design.md', absent: 'pipeline.md' },
  { name: 'pipeline-only', document: 'pipeline.md', absent: 'cloud-design.md' },
]) {
  for (const width of [1440, 850, 320]) {
    test(`${name} is reviewed and planned without the other parts at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await importDocument(page, read(name))
      await expect(page.getByRole('link', { name: 'Simulate' })).toHaveCount(0)
      const side = await openSidebar(page, 'Review')
      await expect(side.getByRole('heading', { level: 2, name: 'Review' })).toBeVisible()
      await expect(side.getByText(/^No issues found/)).toBeVisible({ timeout: 60_000 })
      await expect(side).not.toContainText(FOREIGN)
      await accessible(page)
      await side.getByRole('button', { name: 'Generate plan' }).click()
      await expect(files(page)).toContainText(document, { timeout: 60_000 })
      await expect(files(page)).toContainText('design.json')
      await expect(files(page)).not.toContainText(absent)
      await expect(files(page)).not.toContainText('technical-design.md')
      await expect(dialog(page)).not.toContainText(FOREIGN)
      // One part, so there is nothing to choose between.
      await expect(dialog(page).getByTestId('plan-coverage')).toHaveCount(0)
      await accessible(page)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    })
  }
}

test('the whole project or one part of it is planned, equal to the command line', async ({ page }) => {
  test.setTimeout(300_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('delivery'))
  const dir = mkdtempSync(join(tmpdir(), 'cascade-parts-'))
  const exported = page.waitForEvent('download')
  await fromMore(page, 'Export project')
  const project = join(dir, 'project.cascade.json')
  await (await exported).saveAs(project)
  for (const [design, option] of [['all', 'Everything'], ['architecture', 'Only the architecture'], ['cloud', 'Only the cloud'], ['pipeline', 'Only the pipeline']] as const) {
    await openPlan(page)
    const choice = dialog(page).getByTestId('plan-coverage').getByRole('radio', { name: option, exact: true })
    if (design === 'all') await expect(choice).toBeChecked()
    else await choice.check()
    await expect(dialog(page).getByTestId('plan-file-name')).toBeVisible({ timeout: 60_000 })
    const download = page.waitForEvent('download')
    await dialog(page).getByRole('button', { name: 'Generate ZIP' }).click()
    const browser = join(dir, `${design}.browser.zip`)
    await (await download).saveAs(browser)
    const native = join(dir, `${design}.native.zip`)
    execFileSync('dotnet', ['run', '--project', join(REPO, 'engine/src/Cascade.Cli'), '-c', 'Release', '--', 'plan', project, '--design', design, '--out', native], { stdio: 'pipe' })
    expect(hash(browser), design).toBe(hash(native))
    await page.keyboard.press('Escape')
    await expect(dialog(page)).toBeHidden()
  }
})

for (const width of [850, 320]) {
  test(`a long project name does not widen the project list at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const doc = read('delivery')
    doc.name = 'Order notifications for every region with a rather long project name'
    await importDocument(page, doc)
    await page.goto('/app')
    await expect(page.getByRole('article').getByRole('link', { name: doc.name })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  })
}

test('an error in the architecture blocks the whole plan, and not one of the cloud alone', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const doc = read('delivery')
  // Two operations of one service answer the same route, which the document format allows.
  const service = doc.nodes.find((n: { spec: { operations?: { trigger: { type: string } }[] } }) => n.spec.operations?.some(o => o.trigger.type === 'http'))
  const operation = service.spec.operations.find((o: { trigger: { type: string } }) => o.trigger.type === 'http')
  service.spec.operations.push({ ...operation, id: 'op-twin', name: `${operation.name}Twin` })
  await importDocument(page, doc)
  const generate = dialog(page).getByRole('button', { name: 'Generate ZIP' })
  await page.getByTestId('generate-plan').click()
  await expect(dialog(page)).toContainText('Fix them in the review before generating a plan.', { timeout: 60_000 })
  await expect(generate).toBeDisabled()
  await dialog(page).getByRole('radio', { name: 'Only the cloud' }).check()
  await expect(generate).toBeEnabled({ timeout: 60_000 })
})

test('Show puts the stage an issue is about in view and selects it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const doc = read('delivery')
  const deploy = doc.design.delivery.pipeline.stages.find((s: { kind: string }) => s.kind === 'deploy')
  delete deploy.environmentId
  await importDocument(page, doc)
  await showParts(page, 'stage')
  const side = await openSidebar(page, 'Review')
  await side.getByRole('button', { name: new RegExp(`^Show: .*${deploy.name}.*environment`) }).first().click()
  await expect(stageCard(page, deploy.name)).toBeInViewport()
  await expect(page.locator('.vue-flow__node.selected')).toContainText(deploy.name)
})

test('a second environment does not fold the section it is added in', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('cloud-only'))
  const side = await openProjectSection(page, 'Environments')
  const add = side.getByTestId('add-environment')
  const section = side.locator('details').filter({ has: page.getByRole('heading', { name: 'Environments', exact: true }) })
  for (const count of [1, 2, 3]) {
    await add.click()
    await expect(section.getByLabel('Name', { exact: true })).toHaveCount(count)
    await expect(add).toBeVisible()
  }
})
