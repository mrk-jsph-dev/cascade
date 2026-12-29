import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from './test'
import { everyTechnology, importDocument, openSidebar, serviceCard, settleToasts, showParts } from './helpers'

// Choosing Node.js for services, workers and gateways: options follow the language, switching clears
// what does not fit in one undoable step, and misfits in imported designs are reported.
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

test('options wait for a language, follow it, and a switch clears misfits in one undoable step', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, { ...read('delivery'), name: 'Language switch' })
  const panel = await openTechnology(page, 'Notification API')

  await row(panel, 'data-access').click()
  await expect(page.getByText('Choose a language and framework first. The options here depend on it.')).toBeVisible()
  await expect(page.locator('[data-option]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Leave to coding agent' })).toBeEnabled()
  await page.keyboard.press('Escape')

  await choose(page, panel, 'language-framework', 'net10.0')
  expect(await optionsOf(page, panel, 'data-access')).toEqual(['efcore', 'dapper'])
  await choose(page, panel, 'data-access', 'efcore')
  await expect(row(panel, 'data-access')).toContainText('EF Core')
  // The .NET options have no recorded check, so the tab must not claim one.
  await expect(panel.getByText(/Options checked against/)).toHaveCount(0)

  await choose(page, panel, 'language-framework', 'nodejs-26')
  const notice = page.locator('[data-sonner-toast]', { hasText: 'Cleared EF Core: not for this language.' })
  await expect(notice).toBeVisible()
  await shot(page, info.outputPath('switch-message.png'))
  await expect(row(panel, 'data-access')).toContainText('Not chosen yet')
  await notice.getByRole('button', { name: 'Undo' }).click()
  await expect(row(panel, 'data-access')).toContainText('EF Core')
  await expect(row(panel, 'language-framework')).toContainText('.NET 10')

  await choose(page, panel, 'language-framework', 'nodejs-26')
  await expect(panel.getByText(/Options checked against each project's official pages on 2026-12-25/)).toBeVisible()
  expect(await optionsOf(page, panel, 'data-access')).toEqual(['typeorm', 'kysely', 'prisma', 'drizzle'])
})

test('a Node.js gateway is never offered YARP, and its hosting follows', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, { ...read('delivery'), name: 'Node.js gateway' })
  const panel = await openTechnology(page, 'API Gateway')
  await choose(page, panel, 'language-framework', 'nodejs-24')
  await expect(page.getByText('Hosting changed from YARP on Container Apps to Container Apps.')).toBeVisible()
  expect(await optionsOf(page, panel, 'api-communication')).toEqual(['fastify-http-proxy', 'http-proxy-middleware'])

  await showParts(page, 'service')
  await expect(serviceCard(page, 'API Gateway')).toContainText('Container Apps')
  await expect(serviceCard(page, 'API Gateway')).not.toContainText('YARP')
})

test('a library without support for the connected database is disabled with the reason', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const doc = read('node-services')
  for (const node of doc.nodes) if (node.kind === 'database') node.spec.family = 'sqlserver'
  doc.design.delivery.services = []
  await importDocument(page, doc)
  const panel = await openTechnology(page, 'Notification API')
  await row(panel, 'data-access').click()
  const prisma = page.locator('[data-option="prisma"]')
  await expect(prisma).toBeDisabled()
  await expect(prisma).toContainText('Does not support SQL Server. Its documentation points to Prisma ORM 7 for SQL Server.')
  await expect(page.locator('[data-option="typeorm"]')).toBeEnabled()
  await shot(page, info.outputPath('database-disabled.png'))
})

test('an imported misfit stays, is named as one, and is reported in Design review', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const doc = read('node-services')
  doc.design.technologies.find((t: { choice?: string }) => t.choice === 'typeorm').choice = 'efcore'
  await importDocument(page, doc)
  const panel = await openTechnology(page, 'Notification API')
  await expect(row(panel, 'data-access')).toContainText('EF Core (for another language)')
  await openSidebar(page, 'Review')
  await expect(page.getByRole('complementary', { name: /^Review$/ })).toContainText('EF Core is for .NET, but Notification API uses Node.js.', { timeout: 60_000 })
})

test('stored hosting that does not fit stays selected and named, and a long unknown one stays inside the panel', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const doc = read('node-services')
  const gateway = doc.nodes.find((n: { kind: string }) => n.kind === 'gateway')
  const service = doc.nodes.find((n: { kind: string }) => n.kind === 'service')
  const hosting = (id: string) => doc.design.delivery.services.find((s: { nodeIds: string[] }) => s.nodeIds.includes(id))
  hosting(gateway.id).mappingId = 'azure-container-apps-yarp'
  hosting(service.id).mappingId = `azure-${'unknown-'.repeat(4)}service`
  await importDocument(page, doc)
  await showParts(page, 'service')
  const panel = await openSidebar(page, 'Details')
  const select = panel.getByRole('combobox', { name: 'Service', exact: true })
  await serviceCard(page, gateway.name).click()
  await expect(select).toHaveText('YARP on Container Apps (for another language)', { timeout: 60_000 })
  await serviceCard(page, service.name).click()
  await expect(select).toContainText('(not in the catalog)')
  const [inner, outer] = [await select.boundingBox(), await panel.boundingBox()]
  expect(inner!.x + inner!.width).toBeLessThanOrEqual(outer!.x + outer!.width)
  await shot(page, info.outputPath('hosting-unknown.png'))
})

for (const width of [1440, 850, 320] as const) {
  test(`the language picker works by keyboard and is accessible at ${width} px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 })
    await importDocument(page, { ...read('delivery'), name: `Languages ${width}` })
    const panel = await openTechnology(page, 'Notification API', SURFACE[width])
    await shot(page, info.outputPath(`no-language-${width}.png`))
    await row(panel, 'data-access').press('Enter')
    await expect(page.getByText('Choose a language and framework first.')).toBeVisible()
    await shot(page, info.outputPath(`language-first-${width}.png`))
    await page.keyboard.press('Escape')
    await row(panel, 'language-framework').press('Enter')
    await page.locator('[data-option="nodejs-26"]').press('Enter')
    await expect(row(panel, 'language-framework')).toContainText('Node.js 26')
    await row(panel, 'data-access').press('Enter')
    await expect(page.locator('[data-option="typeorm"]')).toBeVisible()
    await settleToasts(page)
    await shot(page, info.outputPath(`node-options-${width}.png`))
    const results = await new AxeBuilder({ page }).include(`[data-option="typeorm"]`).withTags(WCAG).analyze()
    expect(results.violations.map(v => v.id)).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  })
}

test('every choice stays listed for the next component once asked for', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, { ...read('delivery'), name: 'More choices' })
  await page.locator('.vue-flow__node-arch', { hasText: 'Notification API' }).click()
  const panel = await openSidebar(page, 'Details')
  await expect(panel.getByTestId('more-technologies')).toBeVisible()
  await everyTechnology(panel)
  await expect(panel.getByTestId('more-technologies')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.locator('.vue-flow__node-arch', { hasText: 'Notification API' }).click()
  await openSidebar(page, 'Details')
  await expect(panel.locator('[data-capability="data-access"]')).toBeVisible()
  await expect(panel.getByTestId('more-technologies')).toHaveCount(0)
})
