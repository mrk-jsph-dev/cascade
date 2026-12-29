import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from './test'
import { chooseCloud, deselect, openProjectSection, fromMore, importDocument, serviceCard, stageCard, openSidebar, planReady, settleToasts, showParts } from './helpers'

// Moving a design to AWS, and exporting its plan, against the static build with the real engine.
const REPO = resolve(import.meta.dirname, '../../../..')
const read = (name: string) => JSON.parse(readFileSync(join(REPO, `packages/model/fixtures/readiness/${name}.cascade.json`), 'utf8'))

async function expectAccessible(page: Page): Promise<void> {
  await settleToasts(page)
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([])
}

test('changing Azure to AWS suggests services as one step, and undo restores the Azure ones', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('delivery'))
  await showParts(page, 'service')
  await expect(serviceCard(page, 'Notification API')).toContainText('Container Apps')
  const details = await chooseCloud(page, 'AWS')
  await expect(page.getByText(/Suggested AWS matches for 6 services\. .*Pipeline sign-in changed to AWS\. Removed from the pipeline: Deploy infrastructure \(Bicep\)\./)).toBeVisible()
  await expect(serviceCard(page, 'Notification API')).toContainText('Proposed: Amazon ECS on Fargate')
  await serviceCard(page, 'Notification API').click()
  await expect(details.getByRole('link', { name: /Source, checked 2026-12-/ })).toHaveAttribute('href', /^https:\/\/(docs\.)?aws\.amazon\.com\//)

  await deselect(page)
  await showParts(page, 'stage')
  await stageCard(page, 'Deploy to Development').click()
  await expect(details.locator('[data-step="aws-login"]')).toContainText('Sign in to AWS (OIDC)')
  await expect(details.getByTestId('needs-deploy-step')).toContainText('your AWS deploy command')

  // Showing the stages is a step of its own.
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: /^Undo/ }).first().click()
  await expect(serviceCard(page, 'Notification API')).toContainText('Container Apps')
  await expect(serviceCard(page, 'Notification API')).not.toContainText('Proposed')
})

test('the cloud can be chosen only once the catalog has loaded, and the reason is given', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Holding back the engine files does not reliably delay the engine in Playwright WebKit and Firefox.')
  await page.setViewportSize({ width: 1440, height: 900 })
  let release = () => {}
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/_framework/**', async (route) => {
    await held
    await route.continue()
  })
  await importDocument(page, read('delivery'))
  await showParts(page, 'service', { loaded: false })
  const details = await openSidebar(page, 'Details')
  await expect(details.getByRole('combobox', { name: 'Main cloud' })).toBeDisabled()
  await expect(details.getByText('Loading the technology catalog.').first()).toBeVisible()
  await serviceCard(page, 'Notification API').click()
  const service = details.getByRole('combobox', { name: 'Service', exact: true })
  await expect(service).toHaveText('azure-container-apps')
  release()
  // A field that is already open takes the names once they arrive.
  await expect(service).toHaveText('Container Apps', { timeout: 60_000 })
  await deselect(page)
  await openProjectSection(page, 'Cloud')
  await expect(details.getByRole('combobox', { name: 'Main cloud' })).toBeEnabled({ timeout: 60_000 })
  await chooseCloud(page, 'AWS')
  await expect(serviceCard(page, 'Notification API')).toContainText('Proposed: Amazon ECS on Fargate')
})

test('leaving the cloud open keeps the services and the choice is saved', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('delivery'))
  await showParts(page, 'service')
  await chooseCloud(page, 'Not decided yet')
  await expect(serviceCard(page, 'Notification API')).toBeVisible()
  const exported = page.waitForEvent('download')
  await fromMore(page, 'Export project')
  const saved = JSON.parse(readFileSync((await (await exported).path())!, 'utf8'))
  expect(saved.design.delivery.targetDecision).toEqual({ status: 'unresolved' })
  expect(saved.design.delivery.target).toBeUndefined()
  expect(saved.design.delivery.services).toHaveLength(6)
})

test('the plan offers only the workflow for AWS and equals the CLI archive', async ({ page }) => {
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const doc = read('aws-services')
  // The workflow needs a step that deploys in every deploy stage; the fixture leaves that open.
  for (const stage of doc.design.delivery.pipeline.stages) if (stage.kind === 'deploy') stage.steps.push({ id: `${stage.id}-own`, action: 'other', name: 'Deploy' })
  await importDocument(page, doc)
  const dir = mkdtempSync(join(tmpdir(), 'cascade-aws-'))
  const exported = page.waitForEvent('download')
  await fromMore(page, 'Export project')
  const documentPath = join(dir, 'aws.cascade.json')
  await (await exported).saveAs(documentPath)

  await page.getByTestId('generate-plan').click()
  const plan = page.getByRole('dialog', { name: /^Generate plan$/ })
  await planReady(page)
  await expect(plan.getByRole('checkbox', { name: 'Infrastructure template' })).toBeDisabled()
  await expect(plan).toContainText('The infrastructure template covers Azure only.')
  await plan.getByRole('checkbox', { name: 'Pipeline workflow' }).check()
  await expect(plan.getByRole('list', { name: 'Files in the ZIP' })).toContainText('reference/github-workflows/delivery.yml')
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
  test(`at ${width} px the suggestions fit the panel`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 })
    const doc = read('aws-services')
    doc.design.delivery.services = []
    doc.design.delivery.target = 'azure'
    await importDocument(page, doc)
    const details = await chooseCloud(page, 'AWS')
    await details.getByTestId('suggest-services').click()
    await expect(page.getByText('No AWS match for Mobile App.')).toBeVisible()
    await expect(details.getByTestId('confirm-suggestions')).toBeVisible()
    await settleToasts(page)
    await page.screenshot({ path: info.outputPath(`aws-suggestions-${width}.png`) })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    const box = await details.boundingBox()
    for (const id of ['suggest-services', 'confirm-suggestions']) {
      const inner = await details.getByTestId(id).boundingBox()
      expect(inner!.x).toBeGreaterThanOrEqual(box!.x)
      expect(inner!.x + inner!.width).toBeLessThanOrEqual(box!.x + box!.width)
    }
    await expectAccessible(page)
  })
}
