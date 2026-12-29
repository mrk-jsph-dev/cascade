import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from './test'
import { backToProjects, fitCanvas, openDesign, settled } from './helpers'

// Workspace flows against the static build. Every test starts with an empty browser profile
// (Playwright gives each test a fresh context), so IndexedDB starts empty.
const require = createRequire(import.meta.url)
const EXAMPLE_PATH = require.resolve('@cascade/model/examples/wallet.cascade.json')

/** Fails the test if the page requests anything outside the site's own origin. */
function forbidThirdPartyRequests(page: Page): string[] {
  const foreign: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (!['http:', 'https:'].includes(url.protocol)) return
    if (url.origin !== 'http://localhost:4173') foreign.push(request.url())
  })
  return foreign
}

test('every template opens its registered pattern guide', async ({ page }) => {
  const guides = [
    { name: 'Support Assistant', path: '/docs/pattern-support-assistant' },
    { name: 'E-commerce Platform', path: '/docs/pattern-ecommerce' },
    { name: 'Wallet and notifications', path: '/docs/pattern-wallet-notifications' },
    { name: 'Containerized web app on AWS', path: '/docs/pattern-web-app-aws' },
    { name: 'Tagged release', path: '/docs/pattern-tagged-release' },
  ]

  for (const guide of guides) {
    await page.goto('/templates')
    await settled(page)
    await page.getByRole('article', { name: guide.name })
      .getByRole('link', { name: `Guide for ${guide.name}` })
      .click()
    await expect(page).toHaveURL(new RegExp(`${guide.path}$`))
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  }
})

for (const [name, cards] of [
  ['Containerized web app on AWS', 7],
  ['Tagged release', 10],
] as const) {
  test(`the template ${name} opens with its cards`, async ({ page }) => {
    await openDesign(page, name)
    await expect(page.locator('.vue-flow__node-arch')).toHaveCount(cards)
  })
}

async function importFile(page: Page, name: string, contents: string | Buffer): Promise<void> {
  await page.locator('input[type="file"]').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(contents) })
}

test('a project opens while the browser still waits for an answer about persistent storage', async ({ page }) => {
  await page.addInitScript(() => {
    StorageManager.prototype.persisted = () => Promise.resolve(false)
    StorageManager.prototype.persist = () => {
      document.documentElement.dataset.asked = 'true'
      return new Promise(() => {})
    }
  })
  await openDesign(page, 'Digital Wallet')
  await expect(page.locator('html')).toHaveAttribute('data-asked', 'true')
})

test('a template opened as a copy persists across reloads', async ({ page }) => {
  const foreign = forbidThirdPartyRequests(page)
  await openDesign(page, 'E-commerce Platform')
  await expect(page.locator('.vue-flow__node-arch')).toHaveCount(12)
  await expect(page.locator('.vue-flow__edge')).toHaveCount(12)

  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'E-commerce Platform' })).toBeVisible()

  await backToProjects(page)
  await expect(page).toHaveURL(/\/app$/)
  await expect(page.getByRole('list', { name: 'Projects' }).getByRole('listitem')).toHaveCount(1)
  expect(foreign).toEqual([])
})

test('New project opens a blank canvas at once, with nothing to fill in first', async ({ page }) => {
  await page.goto('/app/new')
  await expect(page.getByRole('heading', { level: 1, name: 'Untitled' })).toBeVisible()
  await expect(page.getByTestId('canvas-empty')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('textbox')).toHaveCount(0)
})

test('a template link to New project opens a stored copy of the template', async ({ page }) => {
  await page.goto('/app/new?template=wallet-notifications')
  await expect(page).toHaveURL(/\/app\/p\/[^/]+\/design$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Wallet and notifications' })).toBeVisible()
  await page.goto('/app')
  await expect(page.getByRole('list', { name: 'Projects' }).getByRole('listitem')).toHaveCount(1)
})

test('a link to a template that is no longer offered leads to the gallery', async ({ page }) => {
  await page.goto('/app/new?template=flash-sale')
  await expect(page).toHaveURL(/\/templates$/)
  await expect(page.getByRole('article')).toHaveCount(6)
})

test('two whole designs open as two joined cards, and each opens into its parts', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/templates')
  await expect(page.getByRole('article', { name: 'Wallet and notifications' }).getByRole('img')).toHaveAccessibleName('Diagram: 2 items, 1 line')
  await openDesign(page, 'Wallet and notifications')
  const closed = page.locator('.vue-flow__node-closedGroup')
  await expect(closed).toHaveCount(2)
  await expect(closed.filter({ hasText: 'Digital Wallet' })).toContainText('10 parts')
  await expect(closed.filter({ hasText: 'Notification Hub' })).toContainText('9 parts')
  await expect(page.locator('.vue-flow__edge')).toHaveCount(1)
  for (const [name, parts] of [['Notification Hub', 9], ['Digital Wallet', 19]] as const) {
    // Opening one moves the view into it, so the other is brought back into view first.
    await fitCanvas(page)
    await closed.filter({ hasText: name }).getByRole('button', { name: `Open ${name}` }).click()
    await expect(page.locator('.vue-flow__node-arch[data-id]')).toHaveCount(parts)
  }
  await expect(closed).toHaveCount(0)
  await expect(page.locator('.vue-flow__edge')).toHaveCount(18)
})

test('New project on Projects and every old way to start open the same empty canvas', async ({ page }) => {
  await page.goto('/app')
  await page.getByRole('main').getByRole('link', { name: 'New project' }).click()
  await expect(page.getByTestId('canvas-empty')).toBeVisible()
  for (const path of ['/app/sketch?start=cloud', '/app/sketch?start=pipeline', '/app/new?start=cloud']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: 'Untitled' })).toBeVisible()
    await expect(page.getByTestId('canvas-empty')).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
})

test('Projects offers one New project button, and storage lives in Settings', async ({ page }) => {
  await page.goto('/app')
  await expect(page.getByRole('heading', { name: 'Nothing here yet' })).toBeVisible()
  await expect(page.getByRole('main').getByRole('link', { name: 'New project' })).toHaveCount(1)
  await expect(page.getByRole('heading', { name: 'Browser storage' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Delete all projects…' })).toHaveCount(0)
})

test('invalid imports are rejected with a reason and store nothing', async ({ page }) => {
  await page.goto('/app')
  await expect(page.getByRole('heading', { name: 'Nothing here yet' })).toBeVisible()

  await importFile(page, 'broken.json', '{"format": "cascade.architecture", ')
  const alert = page.getByRole('alert').filter({ hasText: 'Could not import broken.json' })
  await expect(alert).toContainText('not valid JSON')

  const hostile = JSON.parse(readFileSync(EXAMPLE_PATH, 'utf8')) as Record<string, unknown>
  hostile.name = '<img src=x onerror=alert(1)>'
  hostile.extra = true
  await importFile(page, 'hostile.json', JSON.stringify(hostile))
  await expect(page.getByRole('alert').filter({ hasText: 'hostile.json' })).toContainText('unknown property "extra"')

  // Backups may be larger than one document, so the 5 MB document limit applies once the file is
  // known to be a document rather than a backup.
  await importFile(page, 'huge.json', JSON.stringify({ format: 'cascade.architecture', pad: 'x'.repeat(5 * 1024 * 1024) }))
  await expect(page.getByRole('alert').filter({ hasText: 'huge.json' })).toContainText('larger than 5 MB')

  // Playwright passes in-memory files only up to 50 MB, so the oversized file is written to disk.
  const enormous = test.info().outputPath('enormous.json')
  writeFileSync(enormous, Buffer.alloc(64 * 1024 * 1024 + 1, 0x20))
  await page.locator('input[type="file"]').setInputFiles(enormous)
  await expect(page.getByRole('alert').filter({ hasText: 'enormous.json' })).toContainText('larger than 64 MB')

  await page.getByRole('button', { name: 'Dismiss import report' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Could not import' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Nothing here yet' })).toBeVisible()
})

test('a valid import opens the project; importing it again creates an independent copy', async ({ page }) => {
  const text = readFileSync(EXAMPLE_PATH, 'utf8')
  await page.goto('/app')
  await importFile(page, 'wallet.cascade.json', text)
  await expect(page).toHaveURL(/\/app\/p\/example-wallet\/design$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Digital Wallet' })).toBeVisible()

  await page.goto('/app')
  await importFile(page, 'wallet.cascade.json', text)
  await expect(page.getByText(/imported as a copy because a project with the same id exists/)).toBeVisible()
  // The import opens the copy after the notice appears; leaving before that navigation lands
  // would race it.
  await expect(page).toHaveURL(/\/app\/p\/(?!example-wallet\/)[^/]+\/design$/)
  await page.goto('/app')
  await expect(page.getByRole('link', { name: 'Digital Wallet' })).toHaveCount(2)
})

test('projects can be exported, duplicated and deleted', async ({ page }) => {
  await openDesign(page, 'Flash Sale')
  await page.goto('/app')
  const projects = page.getByRole('list', { name: 'Projects' }).getByRole('listitem')
  await expect(projects).toHaveCount(1)

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export Flash Sale' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('flash-sale.cascade.json')
  const exported = JSON.parse(readFileSync(await download.path(), 'utf8')) as { name: string, format: string }
  expect(exported).toMatchObject({ name: 'Flash Sale', format: 'cascade.architecture' })

  await page.getByRole('button', { name: 'Duplicate Flash Sale' }).click()
  await expect(projects).toHaveCount(2)
  await expect(page.getByRole('link', { name: 'Flash Sale (copy)' })).toBeVisible()

  await page.getByRole('button', { name: 'Delete Flash Sale (copy)' }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText('Delete “Flash Sale (copy)”?')
  await dialog.getByRole('button', { name: 'Delete project' }).click()
  await expect(projects).toHaveCount(1)
  await expect(page.getByRole('link', { name: 'Flash Sale (copy)' })).toHaveCount(0)

  await page.reload()
  await expect(projects).toHaveCount(1)
})

test('an unknown project shows a not-found state', async ({ page }) => {
  await page.goto('/app/p/does-not-exist/design')
  await expect(page.getByRole('alert')).toContainText('Project not found')
  await backToProjects(page)
  await expect(page).toHaveURL(/\/app$/)
})

test('a project open in another tab is read-only here', async ({ page }) => {
  await openDesign(page, 'Digital Wallet')
  const second = await page.context().newPage()
  await second.goto(page.url())
  await expect(second.getByRole('status').filter({ hasText: 'open in another tab' })).toBeVisible()
  await page.close()
  await second.reload()
  await expect(second.getByRole('heading', { level: 1, name: 'Digital Wallet' })).toBeVisible()
  await expect(second.getByText('open in another tab')).toHaveCount(0)
})

async function expectNoAxeViolations(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle')
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([])
}

const TITLES = { '/app': 'Projects · Cascade', '/app/settings': 'Settings · Cascade' }
for (const [path, title] of Object.entries(TITLES)) {
  test(`${path} has its own page title`, async ({ page }) => {
    await page.goto(path)
    await expect(page).toHaveTitle(title)
  })
}

for (const path of ['/app', '/app/settings', '/templates']) {
  test(`no WCAG 2.2 AA violations on ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 })
    await page.goto(path)
    await expectNoAxeViolations(page)
  })
}

test('no WCAG 2.2 AA violations on an open project and the populated workspace', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await openDesign(page, 'E-commerce Platform')
  await expectNoAxeViolations(page)
  await page.goto('/app')
  await expect(page.getByRole('list', { name: 'Projects' })).toBeVisible()
  await expectNoAxeViolations(page)
})

test('old links to the retired simulation and code scaffold open the canvas and say so', async ({ page }) => {
  await openDesign(page, 'Digital Wallet')
  const address = page.url()
  for (const [mode, notice] of [['generate', 'Code scaffold export is no longer available.'], ['simulate', 'Simulation is no longer available. Your design is unchanged.']] as const) {
    await page.goto(address.replace(/\/design$/, `/${mode}`))
    await expect(page).toHaveURL(address)
    await expect(page.getByText(notice, { exact: false })).toBeVisible()
  }
})
