import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { fromMore } from './helpers'

// Settings against the static build. Each test starts with an empty browser profile.
const require = createRequire(import.meta.url)
const WALLET = readFileSync(require.resolve('@cascade/model/examples/wallet.cascade.json'), 'utf8')

async function openTemplate(page: Page, name: string): Promise<void> {
  await page.goto('/templates')
  await page.getByRole('article', { name }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}

async function importFile(page: Page, name: string, contents: string | Buffer): Promise<void> {
  await page.locator('input[type="file"]').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(contents) })
}

const usageTable = (page: Page) => page.getByRole('table', { name: 'Storage used by each project' })

/** Fails the test if the page requests anything outside the site's own origin. */
function forbidThirdPartyRequests(page: Page): string[] {
  const foreign: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (['http:', 'https:'].includes(url.protocol) && url.origin !== 'http://localhost:4173') foreign.push(request.url())
  })
  return foreign
}

test('Settings is reachable from the site header and from a project', async ({ page }) => {
  await page.goto('/app')
  await page.getByRole('link', { name: 'Settings' }).click()
  await expect(page).toHaveURL(/\/app\/settings$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Settings' })).toHaveAttribute('aria-current', 'page')

  await openTemplate(page, 'Digital Wallet')
  await fromMore(page, 'Settings')
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
})

test('local data lists each project with its storage', async ({ page }) => {
  await page.goto('/app/settings')
  await expect(page.getByText('No projects are stored in this browser.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Back up all projects' })).toBeDisabled()

  await openTemplate(page, 'Flash Sale')
  await page.goto('/app/settings')
  const table = usageTable(page)
  await expect(table.getByRole('rowheader', { name: 'Flash Sale' })).toBeVisible()
  await expect(table.getByRole('rowheader', { name: '1 project' })).toBeVisible()
  await expect(page.getByRole('meter')).toBeVisible()
})

test('a backup restores every project after all data is cleared', async ({ page }) => {
  const foreign = forbidThirdPartyRequests(page)
  await openTemplate(page, 'Flash Sale')
  await openTemplate(page, 'Notification Hub')
  await page.goto('/app/settings')

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Back up all projects' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/^cascade-backup-\d{4}-\d{2}-\d{2}\.json$/)
  const backup = readFileSync((await download.path())!, 'utf8')
  expect(JSON.parse(backup)).toMatchObject({ format: 'cascade.backup', formatVersion: 1, documents: [{ name: 'Notification Hub' }, { name: 'Flash Sale' }] })

  await page.getByRole('button', { name: 'Clear all data…' }).click()
  await page.getByRole('alertdialog').getByRole('textbox').fill('clear all data')
  await page.getByRole('alertdialog').getByRole('button', { name: 'Clear all data' }).click()
  await expect(page.getByText('No projects are stored in this browser.')).toBeVisible()

  await importFile(page, 'backup.json', backup)
  await expect(page.getByText('Restored 2 projects from the backup.')).toBeVisible()
  await expect(usageTable(page).getByRole('rowheader', { name: '2 projects' })).toBeVisible()
  await page.goto('/app')
  await expect(page.getByRole('list', { name: 'Projects' }).getByRole('listitem')).toHaveCount(2)
  expect(foreign).toEqual([])
})

test('a backup with a bad entry restores the rest and names the failure', async ({ page }) => {
  await page.goto('/app')
  const broken = { ...JSON.parse(WALLET) as Record<string, unknown>, name: 'Broken wallet', nodes: 'none' }
  await importFile(page, 'mixed.json', JSON.stringify({ format: 'cascade.backup', formatVersion: 1, documents: [JSON.parse(WALLET), broken] }))
  const report = page.getByRole('alert').filter({ hasText: 'could not be restored' })
  await expect(report).toContainText('1 project in mixed.json could not be restored')
  await expect(report).toContainText('Broken wallet:')
  await expect(report).toContainText('The other project was restored.')
  await expect(page.getByRole('list', { name: 'Projects' }).getByRole('listitem')).toHaveCount(1)
})

test('importing a single project from Settings opens it', async ({ page }) => {
  await page.goto('/app/settings')
  await importFile(page, 'wallet.cascade.json', WALLET)
  await expect(page).toHaveURL(/\/app\/p\/[^/]+\/design$/)
})

test('clearing all data needs the typed phrase and removes Cascade preferences', async ({ page }) => {
  await openTemplate(page, 'Digital Wallet')
  await page.goto('/app/settings')
  await page.getByRole('radio', { name: 'Reduce motion' }).check()
  await page.evaluate(() => localStorage.setItem('unrelated', 'kept'))

  await page.getByRole('button', { name: 'Clear all data…' }).click()
  const dialog = page.getByRole('alertdialog')
  const confirm = dialog.getByRole('button', { name: 'Clear all data' })
  await expect(confirm).toBeDisabled()
  await dialog.getByRole('textbox').fill('clear all')
  await expect(confirm).toBeDisabled()
  await dialog.getByRole('textbox').fill('clear all data')
  await confirm.click()

  await expect(page.getByText('Cleared all Cascade data from this browser.')).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Match the system setting' })).toBeChecked()
  await expect(page.locator('html')).not.toHaveAttribute('data-motion')
  // Only the motion default remains, which every page load writes as well.
  const items = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage)))
  expect(items).toEqual({ 'unrelated': 'kept', 'cascade:motion': 'system' })
  await page.goto('/app')
  await expect(page.getByText('No projects yet')).toBeVisible()
})

test('clearing is disabled while a project is open in another tab', async ({ page }) => {
  await openTemplate(page, 'Digital Wallet')
  const settings = await page.context().newPage()
  await settings.goto('/app/settings')
  await expect(settings.getByRole('button', { name: 'Clear all data…' })).toBeDisabled()
  await expect(settings.getByText('A project is open for editing in another tab. Close it first.')).toBeAttached()

  await page.close()
  await settings.reload()
  await expect(settings.getByRole('button', { name: 'Clear all data…' })).toBeEnabled()
})

test('the motion preference applies at once and survives a reload', async ({ page }) => {
  await page.goto('/app/settings')
  await expect(page.getByRole('radio', { name: 'Match the system setting' })).toBeChecked()

  await page.getByRole('radio', { name: 'Reduce motion' }).check()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
  await page.reload()
  await expect(page.getByRole('radio', { name: 'Reduce motion' })).toBeChecked()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')

  await page.getByRole('radio', { name: 'Full motion' }).check()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'full')
  await page.getByRole('radio', { name: 'Match the system setting' }).check()
  await expect(page.locator('html')).not.toHaveAttribute('data-motion')
})

test('Settings opens the shortcut sheet at All pages, which lists every shortcut by page', async ({ page }) => {
  await page.goto('/app/settings')
  await page.getByRole('button', { name: 'Show all shortcuts' }).click()
  const sheet = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
  await expect(sheet.getByRole('button', { name: 'All pages' })).toHaveAttribute('aria-pressed', 'true')
  await expect(sheet.getByRole('heading', { level: 3 })).toHaveText(['Every page', 'Design', 'Simulate'])
  const redo = sheet.getByRole('definition').filter({ has: page.getByText('or') }).first()
  await expect(redo).toBeVisible()
  await expect(sheet.getByRole('term')).toContainText(['Show keyboard shortcuts', 'Undo', 'Redo', 'Run the simulation'])
  await page.keyboard.press('Escape')

  // The sheet's binding registers once the client-only part of the page has mounted, which the
  // loaded project listing confirms. `?` opens it at This page.
  await page.goto('/app')
  await expect(page.getByText('No projects yet')).toBeVisible()
  await page.keyboard.press('?')
  await expect(sheet.getByRole('button', { name: 'This page' })).toHaveAttribute('aria-pressed', 'true')
  await sheet.getByRole('button', { name: 'All pages' }).click()
  await expect(sheet.getByRole('heading', { level: 3, name: 'Design' })).toBeVisible()
})

test('no WCAG 2.2 AA violations on Settings, empty and populated', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  for (const populated of [false, true]) {
    if (populated) await openTemplate(page, 'E-commerce Platform')
    await page.goto('/app/settings')
    await expect(page.getByRole('meter').or(page.getByText('does not report storage usage'))).toBeVisible()
    await page.waitForLoadState('networkidle')
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([])
  }
})

test('Settings reflows at 320 px without horizontal scrolling of the page', async ({ page }) => {
  await openTemplate(page, 'E-commerce Platform')
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/app/settings')
  await expect(usageTable(page)).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})
