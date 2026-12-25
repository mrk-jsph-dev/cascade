import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from './test'
import { fromMore, importDocument } from './helpers'

// Deployment and pipeline design, and the optional references in the plan export, against the
// static build with the real engine. The archive with references must equal `cascade plan
// --include infrastructure,pipeline` byte for byte.
const REPO = resolve(import.meta.dirname, '../../../..')
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const fixture = () => JSON.parse(readFileSync(join(REPO, 'packages/model/fixtures/readiness/delivery.cascade.json'), 'utf8')) as {
  id: string
  name: string
  nodes: Array<{ id: string, name: string }>
  design: { delivery: { environments: Array<{ name: string }>, pipeline: { stages: Array<{ name: string }> } } }
}

const delivery = (page: Page) => page.getByRole('dialog', { name: 'Deployment and pipeline' })
const plan = (page: Page) => page.getByRole('dialog', { name: 'Generate plan package' })

async function settle(page: Page): Promise<void> {
  await expect.poll(() => page.evaluate(async () => {
    const running = document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity)
    await Promise.all(running.map(animation => animation.finished.catch(() => {})))
    return running.length
  })).toBe(0)
}

async function expectAccessible(page: Page): Promise<void> {
  await settle(page)
  const results = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(WCAG).analyze()
  expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([])
}

/**
 * No text spills out of its box: every visible element inside `root` either fits its width or
 * clips it on purpose (overflow hidden/auto with an ellipsis or a scroll container), and the page
 * itself never scrolls sideways. Text fields are exempt from the width check: they scroll a long
 * value inside themselves (WebKit reports that as scrollWidth on the input), but still must stay
 * inside the dialog.
 */
async function expectNoOverflow(page: Page, root: Locator): Promise<void> {
  const width = page.viewportSize()!.width
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  const spilled = await root.evaluate((element) => {
    const found: string[] = []
    const rootBox = element.getBoundingClientRect()
    for (const el of element.querySelectorAll<HTMLElement>('*')) {
      const box = el.getBoundingClientRect()
      if (box.width === 0 || box.height === 0) continue
      const style = getComputedStyle(el)
      if (style.position === 'fixed') continue
      const clipped = style.overflowX !== 'visible' || style.textOverflow === 'ellipsis'
      const field = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement
      if (!clipped && !field && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) found.push(`${el.tagName.toLowerCase()}.${el.className}: ${el.textContent?.slice(0, 40)}`)
      if (box.right > rootBox.right + 1 || box.left < rootBox.left - 1) found.push(`outside: ${el.tagName.toLowerCase()} ${el.textContent?.slice(0, 40)}`)
    }
    return found
  })
  expect(spilled).toEqual([])
}

async function openDelivery(page: Page): Promise<void> {
  await fromMore(page, 'Deployment and pipeline')
  await expect(delivery(page)).toBeVisible()
}

test('the deployment board edits hosting as one undoable change', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const doc = fixture()
  await importDocument(page, doc)
  await openDelivery(page)

  const aca = delivery(page).getByRole('region', { name: 'Azure · Container Apps environment' })
  await expect(aca.getByRole('button', { name: /Notification API/ })).toBeVisible()
  await expect(delivery(page).getByRole('region', { name: 'Managed services' }).getByRole('button', { name: /Message Broker/ })).toBeVisible()

  await aca.getByRole('button', { name: /Notification API/ }).click()
  await expect(aca.getByRole('button', { name: /Notification API/ })).toHaveAttribute('aria-pressed', 'true')
  await delivery(page).getByLabel('Minimum').fill('2')
  await delivery(page).getByLabel('Maximum').fill('1')
  await delivery(page).getByTestId('delivery-apply').click()
  await expect(delivery(page).getByTestId('delivery-problems')).toHaveText('Fix the highlighted field to use this design.')
  await expect(delivery(page).getByText('The minimum cannot be more than the maximum.')).toBeVisible()
  await delivery(page).getByLabel('Maximum').fill('8')
  await delivery(page).getByTestId('delivery-apply').click()
  await expect(delivery(page)).toBeHidden()
  await expect(page.getByTestId('project-menu')).toBeFocused()

  await openDelivery(page)
  await expect(delivery(page).getByRole('button', { name: /Notification API/ })).toContainText('2–8 replicas')
  await delivery(page).getByRole('button', { name: 'Back' }).click()
  await page.getByRole('button', { name: /^Undo/ }).first().click()
  await openDelivery(page)
  await expect(delivery(page).getByRole('button', { name: /Notification API/ })).toContainText('1–5 replicas')
})

test('the pipeline flow adds a stage after the last one and only offers acyclic dependencies', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, fixture())
  await openDelivery(page)
  await delivery(page).getByRole('tab', { name: 'Pipeline' }).click()
  await delivery(page).getByTestId('add-stage').click()
  const stage = delivery(page).getByRole('complementary')
  await expect(stage.getByRole('heading', { name: 'Build 2' })).toBeVisible()
  // The first stage already waits for nothing; the new one may wait for any stage before it.
  await expect(stage.getByRole('group', { name: 'Waits for' }).getByRole('checkbox')).toHaveCount(5)
  await stage.getByRole('button', { name: 'Remove stage' }).click()
  await delivery(page).getByRole('button', { name: /^Build/ }).first().click()
  // Build is upstream of every other stage, so none can become its dependency.
  await expect(stage.getByRole('group', { name: 'Waits for' })).toHaveCount(0)
  await expectAccessible(page)
})

const readiness = (name: string) => JSON.parse(readFileSync(join(REPO, `packages/model/fixtures/readiness/${name}.cascade.json`), 'utf8')) as ReturnType<typeof fixture>

async function pick(page: Page, scope: Locator, label: string, option: string): Promise<void> {
  await scope.getByRole('combobox', { name: label, exact: true }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

for (const width of [1440, 850, 320] as const) {
  test(`stages get the steps of the design's languages and their tool can be changed at ${width} px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 })
    await importDocument(page, readiness('java-services'))
    await openDelivery(page)
    await delivery(page).getByRole('tab', { name: 'Pipeline' }).click()
    await delivery(page).getByTestId('add-stage').click()
    const stage = delivery(page).getByRole('complementary')
    await expect(stage.getByRole('heading', { name: 'Build 2' })).toBeVisible()
    const steps = stage.getByRole('region', { name: 'Steps' }).getByRole('listitem')
    await expect(steps).toHaveCount(3)
    await expect(steps.nth(1)).toContainText('Set up runtime (Java, Maven)')
    await expect(steps.nth(2)).toContainText('Build (Java, Maven)')

    // The setup step follows the build step's tool, or the job would lack that tool.
    await pick(page, steps.nth(2), 'Tool', 'Java · Gradle')
    await expect(steps.nth(1)).toContainText('Set up runtime (Java, Gradle)')
    await expect(steps.nth(2)).toContainText('Build (Java, Gradle)')

    await pick(page, stage, 'New step', 'Check dependencies')
    const add = stage.getByRole('button', { name: 'Add', exact: true })
    await expect(add).toBeEnabled()
    await add.click()
    await expect(steps.nth(3)).toContainText('Check dependencies (Java, Gradle)')
    await steps.nth(3).scrollIntoViewIfNeeded()
    await settle(page)
    await page.screenshot({ path: info.outputPath(`shared-steps-${width}.png`) })
    await expectNoOverflow(page, delivery(page))
    await expectAccessible(page)
    await delivery(page).getByTestId('delivery-apply').click()
    await expect(delivery(page)).toBeHidden()

    await openDelivery(page)
    await delivery(page).getByRole('tab', { name: 'Pipeline' }).click()
    await delivery(page).getByRole('button', { name: /^Build 2/ }).click()
    await expect(steps.nth(2)).toContainText('Build (Java, Gradle)')
  })
}

test('without the catalog, only a custom stage can be added, and the reason is given', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  // The engine's worker fails to start. WebKit does not let a test block requests made inside a worker.
  await page.addInitScript(() => {
    window.Worker = class extends Worker {
      constructor(_url: string | URL, options?: WorkerOptions) { super('/missing-worker.js', options) }
    }
  })
  await importDocument(page, readiness('java-services'))
  await openDelivery(page)
  await delivery(page).getByRole('tab', { name: 'Pipeline' }).click()
  const add = delivery(page).getByTestId('add-stage')
  await expect(add).toHaveAccessibleDescription('The technology catalog did not load. Reload the page to try again.', { timeout: 60_000 })
  await expect(add).toBeDisabled()
  await pick(page, delivery(page), 'New stage', 'Custom')
  await add.click()
  await expect(delivery(page).getByRole('complementary').getByRole('heading', { name: 'Custom' })).toBeVisible()
})

test('a design without a recorded language still starts with the .NET steps', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, fixture())
  await openDelivery(page)
  await delivery(page).getByRole('tab', { name: 'Pipeline' }).click()
  await delivery(page).getByTestId('add-stage').click()
  const stage = delivery(page).getByRole('complementary')
  await expect(stage.getByRole('region', { name: 'Steps' }).getByRole('listitem')).toContainText(['Check out code', 'Set up .NET', 'Build (.NET)'])
  await stage.getByRole('combobox', { name: 'New step', exact: true }).click()
  await expect(page.getByRole('option', { name: 'List vulnerable packages (.NET)', exact: true })).toBeVisible()
})

for (const width of [1440, 320]) {
  test(`the plan export says what covers AWS and opens the deployment design at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await importDocument(page, JSON.parse(readFileSync(join(REPO, 'packages/model/fixtures/readiness/aws-services.cascade.json'), 'utf8')))
    const opener = page.getByRole('button', { name: 'Generate plan', exact: true })
    await opener.click()
    await expect(plan(page).getByTestId('plan-artifact-infrastructure')).toContainText('The infrastructure template covers Azure only. deployment.md describes your AWS design.', { timeout: 60_000 })
    await expect(plan(page).getByRole('list', { name: 'Technical plan' })).toContainText('deployment.md')
    const button = plan(page).getByRole('button', { name: 'Open Deployment and pipeline' })
    await button.scrollIntoViewIfNeeded()
    await expectAccessible(page)
    await expectNoOverflow(page, plan(page))
    await page.screenshot({ path: `test-results/plan-artifacts-${width}.png` })
    await button.focus()
    await page.keyboard.press('Enter')
    await expect(plan(page)).toBeHidden()
    await expect(delivery(page).getByRole('combobox', { name: 'Deployment target' })).toHaveText('AWS')
    await expect.poll(() => delivery(page).evaluate(element => element.contains(document.activeElement))).toBe(true)
    await page.keyboard.press('Escape')
    await expect(delivery(page)).toBeHidden()
    await expect(opener).toBeFocused()
  })
}

test('the export includes the opted-in references, byte-identical to the CLI', async ({ page }) => {
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const doc = fixture()
  await importDocument(page, doc)
  const dir = mkdtempSync(join(tmpdir(), 'cascade-delivery-'))
  const exported = page.waitForEvent('download')
  await fromMore(page, 'Export project')
  const documentPath = join(dir, 'delivery.cascade.json')
  await (await exported).saveAs(documentPath)

  await page.getByTestId('generate-plan').click()
  await expect(plan(page).getByTestId('plan-file-name')).toBeVisible({ timeout: 60_000 })
  const files = plan(page).getByRole('list', { name: 'Technical plan' })
  await expect(files).toContainText('deployment.md')
  await expect(files).not.toContainText('reference/infra/main.bicep')
  for (const name of ['Infrastructure template', 'Pipeline workflow']) {
    const box = plan(page).getByRole('checkbox', { name })
    await expect(box).toBeEnabled()
    await expect(box).not.toBeChecked()
    await box.check()
  }
  await expect(files).toContainText('reference/infra/main.bicep')
  await expect(files).toContainText('reference/github-workflows/delivery.yml')
  await expectAccessible(page)

  const download = page.waitForEvent('download')
  await plan(page).getByRole('button', { name: 'Generate ZIP' }).click()
  const zipPath = join(dir, 'browser.zip')
  await (await download).saveAs(zipPath)
  const nativePath = join(dir, 'native.zip')
  execFileSync('dotnet', ['run', '--project', join(REPO, 'engine/src/Cascade.Cli'), '-c', 'Release', '--', 'plan', documentPath, '--out', nativePath, '--include', 'infrastructure,pipeline'], { stdio: 'pipe' })
  const hash = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex')
  expect(hash(zipPath)).toBe(hash(nativePath))
})

for (const width of [1440, 850, 320]) {
  test(`at ${width} px long names wrap or truncate in the delivery and export dialogs`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const doc = fixture()
    const long = (base: string) => `${base} ${'with a deliberately long descriptive name'.repeat(2)}`.slice(0, 80)
    doc.name = 'Notifications delivery'
    for (const node of doc.nodes) node.name = long(node.name)
    for (const [i, env] of doc.design.delivery.environments.entries()) env.name = long(`${env.name} ${i}`)
    for (const [i, stage] of doc.design.delivery.pipeline.stages.entries()) stage.name = long(`${stage.name} ${i}`)
    await importDocument(page, doc)

    await openDelivery(page)
    await delivery(page).getByRole('button', { name: /^Notification API/ }).click()
    await settle(page)
    await expectNoOverflow(page, delivery(page))
    await delivery(page).getByRole('tab', { name: 'Pipeline' }).click()
    await settle(page)
    await expectNoOverflow(page, delivery(page))
    if (width === 320) await expectAccessible(page)
    await page.keyboard.press('Escape')
    await expect(delivery(page)).toBeHidden()

    await page.getByTestId('generate-plan').click()
    await expect(plan(page).getByTestId('plan-file-name')).toBeVisible({ timeout: 60_000 })
    await plan(page).getByRole('checkbox', { name: 'Infrastructure template' }).check()
    await expect(plan(page).getByRole('list', { name: 'Technical plan' })).toContainText('reference/infra/main.bicep')
    await settle(page)
    await expectNoOverflow(page, plan(page))
  })
}
