import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from './test'
import { backToProjects, settled } from './helpers'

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

async function openTemplate(page: Page, name: string): Promise<void> {
  await page.goto('/templates')
  await page.getByRole('article', { name }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page).toHaveURL(/\/app\/p\/[0-9A-Z]{26}\/design$/)
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}

test('every template opens its registered pattern guide', async ({ page }) => {
  const guides = [
    { name: 'Support Assistant', path: '/docs/pattern-support-assistant' },
    { name: 'Document Extraction', path: '/docs/pattern-document-extraction' },
    { name: 'E-commerce Platform', path: '/docs/pattern-ecommerce' },
    { name: 'Flash Sale', path: '/docs/pattern-flash-sale' },
    { name: 'Digital Wallet', path: '/docs/pattern-digital-wallet' },
    { name: 'Notification Hub', path: '/docs/pattern-notifications' },
    { name: 'Containerized web app on Azure', path: '/docs/pattern-web-app-azure' },
    { name: 'Containerized web app on AWS', path: '/docs/pattern-web-app-aws' },
    { name: 'Containerized web app on Google Cloud', path: '/docs/pattern-web-app-google-cloud' },
    { name: 'Pull request checks', path: '/docs/pattern-pull-request-checks' },
    { name: 'Build and deploy a container', path: '/docs/pattern-build-and-deploy-container' },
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

test('the gallery filter narrows the templates, stays in the address and works by keyboard', async ({ page }) => {
  await page.goto('/templates')
  await settled(page)
  const cards = page.getByRole('main').getByRole('article')
  const filter = page.getByRole('navigation', { name: 'Filter by design' })
  await expect(cards).toHaveCount(13)
  await filter.getByRole('link', { name: 'Cloud' }).focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/templates\?design=cloud$/)
  await expect(cards).toHaveCount(3)
  await expect(filter.getByRole('link', { name: 'Cloud' })).toHaveAttribute('aria-current', 'true')
  await page.goto('/templates?design=pipeline')
  await expect(cards).toHaveCount(3)
  await filter.getByRole('link', { name: 'All' }).click()
  await expect(cards).toHaveCount(13)
  await page.goto('/templates?design=unknown')
  await expect(cards).toHaveCount(13)
})

for (const [name, cards, review] of [
  ['Containerized web app on Azure', 6, 'Cloud review'],
  ['Containerized web app on AWS', 7, 'Cloud review'],
  ['Containerized web app on Google Cloud', 7, 'Cloud review'],
  ['Pull request checks', 3, 'Pipeline review'],
  ['Build and deploy a container', 4, 'Pipeline review'],
  ['Tagged release', 7, 'Pipeline review'],
] as const) {
  test(`the template ${name} opens on its own page and review`, async ({ page }) => {
    await openTemplate(page, name)
    await expect(page.locator('.vue-flow__node-arch')).toHaveCount(cards)
    await expect(page.getByRole('button', { name: new RegExp(review) }).first()).toBeVisible()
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
  await openTemplate(page, 'Digital Wallet')
  await expect(page.locator('html')).toHaveAttribute('data-asked', 'true')
})

test('a template opened as a copy persists across reloads', async ({ page }) => {
  const foreign = forbidThirdPartyRequests(page)
  await openTemplate(page, 'E-commerce Platform')
  await expect(page.locator('.vue-flow__node-arch')).toHaveCount(13)
  await expect(page.locator('.vue-flow__edge')).toHaveCount(13)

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
  await expect(page.getByRole('heading', { name: 'Start your architecture' })).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveCount(0)
})

test('a template link to New project opens a stored copy of the template', async ({ page }) => {
  await page.goto('/app/new?template=wallet')
  await expect(page).toHaveURL(/\/app\/p\/[^/]+\/design$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Digital Wallet' })).toBeVisible()
  await page.goto('/app')
  await expect(page.getByRole('list', { name: 'Projects' }).getByRole('listitem')).toHaveCount(1)
})

test('New project on Projects asks what to start with, by mouse and by keyboard', async ({ page }) => {
  const button = page.getByRole('main').getByRole('button', { name: 'New project' })
  for (const [choice, url] of [['Architecture', /\/design/], ['Cloud', /\/design/], ['Pipeline', /\/design/], ['From a template', /\/templates$/]] as const) {
    await page.goto('/app')
    await button.click()
    await expect(page.getByRole('menuitem')).toHaveCount(4)
    await page.getByRole('menuitem', { name: new RegExp(`^${choice}`) }).click()
    await expect(page).toHaveURL(url)
    if (choice === 'Architecture') await expect(page.getByRole('heading', { name: 'Start your architecture' })).toBeVisible()
    if (choice === 'Cloud') await expect(page.getByTestId('cloud-empty')).toBeVisible()
    if (choice === 'Pipeline') await expect(page.getByTestId('pipeline-empty')).toBeVisible()
  }

  await page.goto('/app')
  await button.focus()
  await page.keyboard.press('Enter')
  const items = page.getByRole('menuitem')
  await expect(items).toHaveCount(4)
  await page.keyboard.press('Escape')
  await expect(items).toHaveCount(0)
  await expect(button).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(items.first()).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('cloud-empty')).toBeVisible()
})

test('Projects offers one New project button, and storage lives in Settings', async ({ page }) => {
  await page.goto('/app')
  await expect(page.getByText('No projects yet')).toBeVisible()
  await expect(page.getByRole('main').getByRole('button', { name: 'New project' })).toHaveCount(1)
  await expect(page.getByRole('heading', { name: 'Browser storage' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Delete all projects…' })).toHaveCount(0)
})

test('invalid imports are rejected with a reason and store nothing', async ({ page }) => {
  await page.goto('/app')
  await expect(page.getByText('No projects yet')).toBeVisible()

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
  await expect(page.getByText('No projects yet')).toBeVisible()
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
  await openTemplate(page, 'Flash Sale')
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
  await openTemplate(page, 'Digital Wallet')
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
  await openTemplate(page, 'E-commerce Platform')
  await expectNoAxeViolations(page)
  await page.goto('/app')
  await expect(page.getByRole('list', { name: 'Projects' })).toBeVisible()
  await expectNoAxeViolations(page)
})

test('every mode of a project is reachable: Simulate and Design link to each other, and an old Code scaffold link opens Design', async ({ page }) => {
  await openTemplate(page, 'Digital Wallet')
  const modes = page.getByRole('navigation', { name: 'Mode' })
  await modes.getByRole('link', { name: 'Simulate' }).click()
  await expect(page).toHaveURL(/\/simulate$/)
  await modes.getByRole('link', { name: 'Design' }).click()
  await expect(page).toHaveURL(/\/design$/)
  // Design links only to the other mode; the retired Code scaffold mode is gone.
  await expect(modes.getByRole('link')).toHaveText([/^\s*Simulate$/])
  await page.getByTestId('project-menu').click()
  await expect(page.getByRole('menuitem', { name: 'Code scaffold' })).toHaveCount(0)
  await page.keyboard.press('Escape')

  // Bookmarks to the retired page land on Design with a notice instead of a dead end.
  await page.goto(page.url().replace(/\/design$/, '/generate'))
  await expect(page).toHaveURL(/\/design$/)
  await expect(page.getByText('Code scaffold export is no longer available.', { exact: false })).toBeVisible()
})
