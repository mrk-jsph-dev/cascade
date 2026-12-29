import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from './test'
import { everyTechnology, importDocument, openSidebar, serviceCard, settleToasts, showParts } from './helpers'

// Choosing Python for services, workers and gateways: only Python options are offered, switching from
// another language clears what does not fit. generated-plans.spec.ts compares the exported plan with
// the command line's.
const REPO = resolve(import.meta.dirname, '../../../..')
const read = (name: string) => JSON.parse(readFileSync(join(REPO, `packages/model/fixtures/readiness/${name}.cascade.json`), 'utf8'))
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const SURFACE = { 1440: 'complementary', 850: 'dialog', 320: 'dialog' } as const

async function openTechnology(page: Page, name: string, surface: 'complementary' | 'dialog' = 'complementary'): Promise<Locator> {
  await page.locator('.vue-flow__node-arch', { hasText: name }).click()
  await openSidebar(page, 'Details')
  const panel = page.getByRole(surface, { name: 'Details' })
  await expect(panel.getByRole('heading', { level: 2, name })).toBeVisible()
  await expect(panel.locator('[data-capability="language-framework"]')).toBeVisible({ timeout: 60_000 })
  await everyTechnology(panel)
  return panel
}

/** A screenshot once finite animations are done, so it shows the settled surface. */
async function shot(page: Page, path: string): Promise<void> {
  await expect.poll(() => page.evaluate(async () => {
    const running = document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity)
    await Promise.all(running.map(animation => animation.finished.catch(() => {})))
    return running.length
  })).toBe(0)
  await page.screenshot({ path })
}

const row = (panel: Locator, capability: string) => panel.locator(`[data-capability="${capability}"]`)

async function optionsOf(page: Page, panel: Locator, capability: string): Promise<string[]> {
  await row(panel, capability).click()
  await expect(page.locator('[data-option]').first()).toBeVisible()
  const ids = await page.locator('[data-option]').evaluateAll(items => items.map(item => (item as HTMLElement).dataset.option!))
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-option]')).toHaveCount(0)
  return ids
}

async function choose(page: Page, panel: Locator, capability: string, option: string): Promise<void> {
  await row(panel, capability).click()
  await page.locator(`[data-option="${option}"]`).click()
  await expect(page.locator('[data-option]')).toHaveCount(0)
}

test('every row offers Python options only, and a switch from .NET or Node.js is one undoable step', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, { ...read('delivery'), name: 'Python switch' })
  const panel = await openTechnology(page, 'Notification API')
  await choose(page, panel, 'language-framework', 'net10.0')
  await choose(page, panel, 'data-access', 'efcore')
  await choose(page, panel, 'language-framework', 'python-3.15')
  const notice = page.locator('[data-sonner-toast]', { hasText: 'Cleared EF Core: not for this language.' })
  await expect(notice).toBeVisible()
  await notice.getByRole('button', { name: 'Undo' }).click()
  await expect(row(panel, 'language-framework')).toContainText('.NET 10')
  await expect(row(panel, 'data-access')).toContainText('EF Core')

  await choose(page, panel, 'language-framework', 'nodejs-26')
  await choose(page, panel, 'data-access', 'typeorm')
  await choose(page, panel, 'language-framework', 'python-3.14')
  await expect(page.locator('[data-sonner-toast]', { hasText: 'Cleared TypeORM 1: not for this language.' })).toBeVisible()
  await expect(row(panel, 'language-framework')).toContainText('Python 3.14')

  await expect(panel.getByText(/Options checked against each project's official pages on 2026-12-25/)).toBeVisible()
  expect(await optionsOf(page, panel, 'api-communication')).toEqual(['fastapi', 'django-rest-framework', 'flask'])
  expect(await optionsOf(page, panel, 'data-access')).toEqual(['sqlalchemy', 'django-orm', 'psycopg'])
  expect(await optionsOf(page, panel, 'validation')).toEqual(['pydantic', 'marshmallow', 'drf-serializers'])
  expect(await optionsOf(page, panel, 'observability')).toEqual(['structlog', 'python-logging'])
  expect(await optionsOf(page, panel, 'async-messaging')).toEqual(['pika', 'aio-pika', 'azure-service-bus-python', 'google-cloud-pubsub-python'])
})

test('a Python gateway runs as a plain container and is offered aiohttp only', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, { ...read('delivery'), name: 'Python gateway' })
  const panel = await openTechnology(page, 'API Gateway')
  await choose(page, panel, 'language-framework', 'python-3.15')
  await expect(page.getByText('Hosting changed from YARP on Container Apps to Container Apps.')).toBeVisible()
  await row(panel, 'api-communication').click()
  await expect(page.locator('[data-option]')).toHaveCount(1)
  await expect(page.locator('[data-option="aiohttp"]')).toContainText('not a ready-made proxy: your team writes the code that forwards requests')
  await page.keyboard.press('Escape')

  await showParts(page, 'service')
  await expect(serviceCard(page, 'API Gateway')).toContainText('Container Apps')
  await expect(serviceCard(page, 'API Gateway')).not.toContainText('YARP')
})

test('the Django ORM is disabled beside SQL Server, with the reason', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const doc = read('python-services')
  for (const node of doc.nodes) if (node.kind === 'database') node.spec.family = 'sqlserver'
  doc.design.delivery.services = []
  await importDocument(page, doc)
  const panel = await openTechnology(page, 'Notification API')
  await row(panel, 'data-access').click()
  const django = page.locator('[data-option="django-orm"]')
  await expect(django).toBeDisabled()
  await expect(django).toContainText('Does not support SQL Server. Django\'s documentation lists SQL Server only as a third-party backend.')
  await expect(page.locator('[data-option="sqlalchemy"]')).toBeEnabled()
})

for (const width of [1440, 850, 320] as const) {
  test(`Python can be chosen by keyboard and its options are accessible at ${width} px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 })
    await importDocument(page, { ...read('delivery'), name: `Python ${width}` })
    const panel = await openTechnology(page, 'Notification API', SURFACE[width])
    await row(panel, 'language-framework').press('Enter')
    const python = page.locator('[data-option="python-3.15"]')
    // Below the .NET and Node.js entries, but in sight before the list is scrolled, except in a phone's sheet.
    if (width > 640) await expect(python).toBeInViewport({ ratio: 0.5 })
    await shot(page, info.outputPath(`languages-${width}.png`))
    await python.press('Enter')
    await expect(row(panel, 'language-framework')).toContainText('Python 3.15')
    await row(panel, 'data-access').press('Enter')
    await expect(page.locator('[data-option="sqlalchemy"]')).toBeVisible()
    await settleToasts(page)
    await shot(page, info.outputPath(`python-options-${width}.png`))
    const results = await new AxeBuilder({ page }).include('[data-option="sqlalchemy"]').withTags(WCAG).analyze()
    expect(results.violations.map(v => v.id)).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  })
}
