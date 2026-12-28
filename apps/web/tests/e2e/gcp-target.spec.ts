import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from './test'
import { card, chooseCloud, fromMore, importDocument, openCloud, planWholeProject, settleToasts } from './helpers'

// Moving a design to Google Cloud, and exporting its plan, against the static build with the real engine.
const REPO = resolve(import.meta.dirname, '../../../..')
const read = (name: string) => JSON.parse(readFileSync(join(REPO, `packages/model/fixtures/readiness/${name}.cascade.json`), 'utf8'))

async function expectAccessible(page: Page): Promise<void> {
  await settleToasts(page)
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([])
}

test('Azure, AWS and Google Cloud can follow each other, and undo steps back through them', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('delivery'))
  await openCloud(page)
  await chooseCloud(page, 'AWS')
  await expect(card(page, 'Message Broker')).toContainText('Proposed: Amazon MQ for RabbitMQ')
  const details = await chooseCloud(page, 'Google Cloud')
  await expect(page.getByText('Suggested Google Cloud matches for 6 services.')).toBeVisible()
  await card(page, 'Message Broker').click()
  await expect(details).toContainText('check that your message client supports it')
  await expect(details.getByRole('link', { name: /Source, checked 2026-12-/ })).toHaveAttribute('href', /^https:\/\/(docs\.)?cloud\.google\.com\//)
  const undo = page.getByRole('button', { name: /^Undo/ }).first()
  await undo.click()
  await expect(card(page, 'Message Broker')).toContainText('Proposed: Amazon MQ for RabbitMQ')
  await undo.click()
  await expect(card(page, 'Message Broker')).toContainText('Service Bus')
})

test('the cloud review warns about a RabbitMQ client on Pub/Sub', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const doc = read('gcp-services')
  for (const t of doc.design.technologies) if (t.choice === 'google-cloud-pubsub-js') t.choice = 'amqplib'
  await importDocument(page, doc)
  await openCloud(page)
  await page.getByRole('button', { name: /^Cloud review/ }).first().click()
  await expect(page.getByRole('complementary', { name: 'Cloud review' })).toContainText('amqplib 2 (RabbitMQ) does not work with Pub/Sub, which hosts Message Broker.', { timeout: 60_000 })
})

test('the plan offers only the workflow for Google Cloud and equals the CLI archive', async ({ page }) => {
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const doc = read('gcp-services')
  // The workflow needs a step that deploys in every deploy stage; the fixture leaves that open.
  for (const stage of doc.design.delivery.pipeline.stages) if (stage.kind === 'deploy') stage.steps.push({ id: `${stage.id}-own`, action: 'other', name: 'Deploy' })
  await importDocument(page, doc)
  const dir = mkdtempSync(join(tmpdir(), 'cascade-gcp-'))
  const exported = page.waitForEvent('download')
  await fromMore(page, 'Export project')
  const documentPath = join(dir, 'gcp.cascade.json')
  await (await exported).saveAs(documentPath)

  await page.getByTestId('generate-plan').click()
  const plan = page.getByRole('dialog', { name: /^Generate \w+ plan$/ })
  await planWholeProject(page)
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
    const doc = read('gcp-services')
    doc.design.delivery.services = []
    doc.design.delivery.target = 'azure'
    await importDocument(page, doc)
    await openCloud(page)
    const details = await chooseCloud(page, 'Google Cloud')
    await details.getByTestId('suggest-services').click()
    await expect(page.getByText('No Google Cloud match for Mobile App.')).toBeVisible()
    await expect(details.getByTestId('confirm-suggestions')).toBeVisible()
    await settleToasts(page)
    await page.screenshot({ path: info.outputPath(`gcp-suggestions-${width}.png`) })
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
