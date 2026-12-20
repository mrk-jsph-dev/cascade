import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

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
    { name: 'E-commerce Platform', path: '/docs/pattern-ecommerce' },
    { name: 'Flash Sale', path: '/docs/pattern-flash-sale' },
    { name: 'Digital Wallet', path: '/docs/pattern-digital-wallet' },
    { name: 'Notification Hub', path: '/docs/pattern-notifications' },
  ]

  await page.goto('/templates')

  for (const guide of guides) {
    await page.goto('/templates')
    await page.getByRole('article', { name: guide.name })
      .getByRole('link', { name: 'Read the pattern guide' })
      .click()
    await expect(page).toHaveURL(new RegExp(`${guide.path}$`))
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  }
})

async function importFile(page: Page, name: string, contents: string | Buffer): Promise<void> {
  await page.locator('input[type="file"]').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(contents) })
}

test('a template opened as a copy persists across reloads', async ({ page }) => {
  const foreign = forbidThirdPartyRequests(page)
  await openTemplate(page, 'E-commerce Platform')
  await expect(page.locator('.vue-flow__node-arch')).toHaveCount(11)
  await expect(page.locator('.vue-flow__edge')).toHaveCount(11)

  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'E-commerce Platform' })).toBeVisible()

  await page.getByRole('link', { name: 'Back to projects' }).click()
  await expect(page).toHaveURL(/\/app$/)
  await expect(page.getByRole('list', { name: 'Projects' }).getByRole('listitem')).toHaveCount(1)
  expect(foreign).toEqual([])
})

test('the new-project form validates the name and creates a blank project', async ({ page }) => {
  await page.goto('/app/new')
  await page.getByRole('button', { name: 'Create project' }).click()
  const name = page.getByLabel('Name')
  await expect(name).toHaveAttribute('aria-invalid', 'true')
  await expect(name).toBeFocused()
  await expect(page.getByText('Enter a project name.')).toBeVisible()

  await name.fill('Payments platform')
  await page.getByLabel('Description').fill('Card payments and refunds.')
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Payments platform' })).toBeVisible()
  await expect(page.getByText('Start your architecture')).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Payments platform' })).toBeVisible()
  await page.goto('/app')
  await expect(page.getByRole('link', { name: 'Payments platform' })).toBeVisible()
})

test('cancel on the new-project form returns to the workspace without creating anything', async ({ page }) => {
  await page.goto('/app/new')
  await page.getByLabel('Name').fill('Abandoned')
  await page.getByRole('link', { name: 'Cancel' }).click()
  await expect(page).toHaveURL(/\/app$/)
  await expect(page.getByText('No projects yet')).toBeVisible()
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

test('deleting all projects requires typing the confirmation phrase', async ({ page }) => {
  await openTemplate(page, 'Notification Hub')
  await page.goto('/app')
  await page.getByRole('button', { name: 'Delete all projects…' }).click()
  const dialog = page.getByRole('alertdialog')
  const confirm = dialog.getByRole('button', { name: 'Delete all projects' })
  await expect(confirm).toBeDisabled()
  await dialog.getByRole('textbox').fill('delete all')
  await confirm.click()
  await expect(page.getByText('No projects yet')).toBeVisible()
})

test('an unknown project shows a not-found state', async ({ page }) => {
  await page.goto('/app/p/does-not-exist/design')
  await expect(page.getByRole('alert')).toContainText('Project not found')
  await page.getByRole('link', { name: 'Back to projects' }).click()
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

for (const path of ['/app', '/app/new', '/templates']) {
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

test('every mode of a project is reachable from the mode tabs', async ({ page }) => {
  await openTemplate(page, 'Digital Wallet')
  const modes = page.getByRole('navigation', { name: /Mode|Project views/ })
  for (const [mode, path] of [['Simulate', /\/simulate$/], ['Code scaffold', /\/generate$/], ['Design', /\/design$/]] as const) {
    await modes.getByRole('link', { name: mode }).click()
    await expect(page).toHaveURL(path)
    if (mode !== 'Design') await expect(modes.getByRole('link', { name: mode })).toHaveAttribute('aria-current', 'page')
  }
})
