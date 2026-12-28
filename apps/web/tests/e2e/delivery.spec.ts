import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from './test'
import { card, fromMore, importDocument, openPipeline, openSidebar } from './helpers'

// The optional references in the plan export, and the ways from it to the pages they come from, against the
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

for (const width of [1440, 320]) {
  test(`the plan export says what covers AWS and opens the pipeline and the cloud design at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await importDocument(page, JSON.parse(readFileSync(join(REPO, 'packages/model/fixtures/readiness/aws-services.cascade.json'), 'utf8')))
    const opener = page.getByRole('button', { name: 'Generate plan', exact: true })
    await opener.click()
    await expect(plan(page).getByTestId('plan-artifact-infrastructure')).toContainText('The infrastructure template covers Azure only. deployment.md describes your AWS design.', { timeout: 60_000 })
    await expect(plan(page).getByRole('list', { name: 'Technical plan' })).toContainText('deployment.md')
    const button = plan(page).getByRole('button', { name: 'Open pipeline' })
    await button.scrollIntoViewIfNeeded()
    await expectAccessible(page)
    await expectNoOverflow(page, plan(page))
    await page.screenshot({ path: `test-results/plan-artifacts-${width}.png` })
    await button.focus()
    await page.keyboard.press('Enter')
    await expect(plan(page)).toBeHidden()
    await expect(card(page, 'Build')).toContainText('steps')
    await expect(page.locator('#main')).toBeFocused()

    await opener.click()
    await plan(page).getByRole('button', { name: 'Open Cloud design' }).click()
    await expect(plan(page)).toBeHidden()
    await expect(card(page, 'Notification API')).toContainText('Amazon ECS on Fargate')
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
  test(`at ${width} px long names wrap or truncate on the pipeline page and in the export dialog`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const doc = fixture()
    const long = (base: string) => `${base} ${'with a deliberately long descriptive name'.repeat(2)}`.slice(0, 80)
    doc.name = 'Notifications delivery'
    for (const node of doc.nodes) node.name = long(node.name)
    for (const [i, env] of doc.design.delivery.environments.entries()) env.name = long(`${env.name} ${i}`)
    for (const [i, stage] of doc.design.delivery.pipeline.stages.entries()) stage.name = long(`${stage.name} ${i}`)
    await importDocument(page, doc)

    await openPipeline(page)
    await settle(page)
    const details = await openSidebar(page, 'Details')
    await expect(details.getByText('What starts it')).toBeVisible()
    await settle(page)
    await expectNoOverflow(page, details)
    await page.keyboard.press('Escape')

    await page.getByTestId('generate-plan').click()
    await expect(plan(page).getByTestId('plan-file-name')).toBeVisible({ timeout: 60_000 })
    await plan(page).getByRole('checkbox', { name: 'Infrastructure template' }).check()
    await expect(plan(page).getByRole('list', { name: 'Technical plan' })).toContainText('reference/infra/main.bicep')
    await settle(page)
    await expectNoOverflow(page, plan(page))
  })
}
