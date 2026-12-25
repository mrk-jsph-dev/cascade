import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from './test'
import { fromMore, importDocument } from './helpers'

// Moving a design to Google Cloud from Azure and AWS, and exporting its plan, against the static build
// with the real engine.
const REPO = resolve(import.meta.dirname, '../../../..')
const read = (name: string) => JSON.parse(readFileSync(join(REPO, `packages/model/fixtures/readiness/${name}.cascade.json`), 'utf8'))
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Deployment and pipeline' })
const target = (page: Page) => dialog(page).getByRole('combobox', { name: 'Deployment target' })
const component = (page: Page, name: string) => dialog(page).getByRole('button', { name: new RegExp(name) }).first()

async function openDelivery(page: Page): Promise<void> {
  await fromMore(page, 'Deployment and pipeline')
  await expect(dialog(page)).toBeVisible()
}

async function choose(page: Page, cloud: string): Promise<void> {
  await target(page).click()
  await page.getByRole('option', { name: cloud, exact: true }).click()
  await expect(target(page)).toHaveText(cloud)
}

async function settle(page: Page): Promise<void> {
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity).length)).toBe(0)
}

async function expectAccessible(page: Page): Promise<void> {
  await settle(page)
  const results = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([])
}

test('Azure, AWS and Google Cloud each keep their own choices while the dialog is open', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('delivery'))
  await openDelivery(page)
  await choose(page, 'AWS')
  await expect(component(page, 'Message Broker')).toContainText('Amazon MQ for RabbitMQ')

  await choose(page, 'Google Cloud')
  const message = dialog(page).getByTestId('target-switch-message')
  await expect(message).toContainText('Suggested Google Cloud services for 6 components.')
  await expect(message).toContainText('Pipeline sign-in changed to Google Cloud.')
  await expect(dialog(page).getByRole('region', { name: 'Google Cloud · Containers on Cloud Run' })).toContainText('Notification API')
  await component(page, 'Message Broker').click()
  await expect(dialog(page).getByRole('complementary')).toContainText('RabbitMQ clients do not work with it')
  await expect(dialog(page).getByRole('link', { name: /Source, checked 2026-12-25/ })).toHaveAttribute('href', /^https:\/\/docs\.cloud\.google\.com\//)
  await expectAccessible(page)

  await choose(page, 'AWS')
  await expect(component(page, 'Message Broker')).toContainText('Amazon MQ for RabbitMQ')
  await choose(page, 'Azure')
  await expect(component(page, 'Notification API')).toContainText('Container Apps')
  await expect(dialog(page).getByTestId('confirm-suggestions')).toHaveCount(0)
  await dialog(page).getByRole('tab', { name: 'Pipeline' }).click()
  await dialog(page).getByRole('button', { name: /^Deploy to Development/ }).first().click()
  await expect(dialog(page).getByRole('complementary')).toContainText('Sign in to Azure (OIDC)')
  await expect(dialog(page).getByRole('complementary')).toContainText('Deploy infrastructure (Bicep)')
})

test('design review warns about a RabbitMQ client on Pub/Sub', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const doc = read('gcp-services')
  for (const t of doc.design.technologies) if (t.choice === 'google-cloud-pubsub-js') t.choice = 'amqplib'
  await importDocument(page, doc)
  await page.getByRole('button', { name: /^Design review/ }).first().click()
  await expect(page.getByRole('complementary', { name: 'Design review' })).toContainText('amqplib 2 (RabbitMQ) does not work with Pub/Sub, which hosts Message Broker.', { timeout: 60_000 })
})

test('confirming the suggestions is one undoable change', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('delivery'))
  await openDelivery(page)
  await choose(page, 'Google Cloud')
  await dialog(page).getByTestId('confirm-suggestions').click()
  await expect(dialog(page).getByTestId('target-switch-message')).toHaveText('All suggestions confirmed.')
  await dialog(page).getByRole('tab', { name: 'Pipeline' }).click()
  await dialog(page).getByRole('button', { name: /^Deploy to Development/ }).first().click()
  await expect(dialog(page).getByRole('complementary')).toContainText('Add your Google Cloud deploy command as a custom step.')
  await dialog(page).getByTestId('delivery-apply').click()
  await expect(dialog(page)).toBeHidden()

  await openDelivery(page)
  await expect(target(page)).toHaveText('Google Cloud')
  await expect(component(page, 'Notification API')).toContainText('Cloud Run')
  await expect(component(page, 'Notification API')).toContainText('1–5 replicas')
  await dialog(page).getByRole('button', { name: 'Back' }).click()
  await page.getByRole('button', { name: /^Undo/ }).first().click()
  await openDelivery(page)
  await expect(target(page)).toHaveText('Azure')
  await expect(component(page, 'Notification API')).toContainText('Container Apps')
})

test('the target can be changed and confirmed with the keyboard alone', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari moves focus to buttons with Tab only when the system setting allows it.')
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('delivery'))
  await openDelivery(page)
  await target(page).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('option', { name: 'Google Cloud', exact: true })).toBeVisible()
  await page.keyboard.type('Google Cloud')
  await expect(page.getByRole('option', { name: 'Google Cloud', exact: true })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(target(page)).toHaveText('Google Cloud')
  await expect(target(page)).toBeFocused()
  await expect(dialog(page).getByTestId('confirm-suggestions')).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(dialog(page).getByTestId('confirm-suggestions')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dialog(page).getByTestId('target-switch-message')).toHaveText('All suggestions confirmed.')
})

test('the plan offers only the workflow for Google Cloud and equals the CLI archive', async ({ page }) => {
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('gcp-services'))
  const dir = mkdtempSync(join(tmpdir(), 'cascade-gcp-'))
  const exported = page.waitForEvent('download')
  await fromMore(page, 'Export project')
  const documentPath = join(dir, 'gcp.cascade.json')
  await (await exported).saveAs(documentPath)

  await page.getByTestId('generate-plan').click()
  const plan = page.getByRole('dialog', { name: 'Generate plan package' })
  await expect(plan.getByTestId('plan-file-name')).toBeVisible({ timeout: 60_000 })
  await expect(plan.getByRole('checkbox', { name: 'Infrastructure template' })).toBeDisabled()
  await expect(plan).toContainText('The infrastructure template covers Azure only.')
  await plan.getByRole('checkbox', { name: 'Pipeline workflow' }).check()
  await expect(plan.getByRole('list', { name: 'Technical plan' })).toContainText('reference/github-workflows/delivery.yml')
  const download = page.waitForEvent('download')
  await plan.getByRole('button', { name: 'Generate ZIP' }).click()
  const zipPath = join(dir, 'browser.zip')
  await (await download).saveAs(zipPath)
  const nativePath = join(dir, 'native.zip')
  execFileSync('dotnet', ['run', '--project', join(REPO, 'engine/src/Cascade.Cli'), '-c', 'Release', '--', 'plan', documentPath, '--out', nativePath, '--include', 'pipeline'], { stdio: 'pipe' })
  const hash = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex')
  expect(hash(zipPath)).toBe(hash(nativePath))
})

for (const width of [1440, 850, 320]) {
  test(`at ${width} px the suggestions fit the dialog`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 })
    const doc = read('gcp-services')
    doc.design.delivery.resources = []
    doc.design.delivery.target = 'azure'
    await importDocument(page, doc)
    await openDelivery(page)
    await choose(page, 'Google Cloud')
    await expect(dialog(page).getByTestId('target-switch-message')).toContainText('No Google Cloud match for Mobile App.')
    await settle(page)
    await page.screenshot({ path: info.outputPath(`gcp-suggestions-${width}.png`) })
    await component(page, 'Notification API').click()
    await settle(page)
    await page.screenshot({ path: info.outputPath(`gcp-hosting-${width}.png`) })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    const box = await dialog(page).boundingBox()
    for (const id of ['target-switch-message', 'confirm-suggestions']) {
      const inner = await dialog(page).getByTestId(id).boundingBox()
      expect(inner!.x).toBeGreaterThanOrEqual(box!.x)
      expect(inner!.x + inner!.width).toBeLessThanOrEqual(box!.x + box!.width)
    }
    if (width === 320) await expectAccessible(page)
  })
}
