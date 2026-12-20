import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// Generate mode against the static build, with the real engine in its worker. The archive the
// browser builds must be byte-identical to the native CLI's archive of the same document, which
// proves the WebAssembly generator and the CI-verified generator produce the same project.
const REPO = resolve(import.meta.dirname, '../../../..')

const checks = (page: Page) => page.getByRole('complementary', { name: 'Generation checks' })

async function openGenerate(page: Page, template: string): Promise<void> {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('/templates')
  await page.getByRole('article', { name: template }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page).toHaveURL(/\/design$/)
  await page.getByRole('navigation', { name: 'Mode' }).getByRole('link', { name: 'Code scaffold' }).click()
  await expect(page).toHaveURL(/\/generate$/)
  await expect(page.getByRole('heading', { level: 1, name: `${template} (Code generation)` })).toBeVisible()
  await expect(checks(page).getByText('Ready to generate.')).toBeVisible({ timeout: 60_000 })
}

async function showView(page: Page, name: string): Promise<void> {
  await page.getByRole('combobox', { name: /view/i }).click()
  await page.getByRole('option', { name, exact: true }).click()
  await expect(page.getByRole('heading', { level: 2, name })).toBeVisible()
}

function sha256(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

test('the browser archive matches the native CLI archive byte for byte', async ({ page }) => {
  test.setTimeout(240_000)
  const foreign: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (['http:', 'https:'].includes(url.protocol) && url.origin !== 'http://localhost:4173') foreign.push(request.url())
  })

  await openGenerate(page, 'E-commerce Platform')
  await showView(page, 'Export')

  const dir = mkdtempSync(join(tmpdir(), 'cascade-generate-'))
  const architecture = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download architecture JSON' }).click()
  const architecturePath = join(dir, 'architecture.cascade.json')
  await (await architecture).saveAs(architecturePath)

  const archive = page.waitForEvent('download')
  await page.getByTestId('download-zip').click()
  const download = await archive
  expect(download.suggestedFilename()).toBe('e-commerce-platform.zip')
  const zipPath = join(dir, 'browser.zip')
  await download.saveAs(zipPath)
  await expect(page.getByTestId('archive-sha256')).toHaveText(`SHA-256 ${sha256(zipPath)}`)

  const nativePath = join(dir, 'native.zip')
  execFileSync('dotnet', ['run', '--project', join(REPO, 'engine/src/Cascade.Cli'), '-c', 'Release', '--', 'generate', architecturePath, '--out', nativePath], { stdio: 'pipe' })
  expect(sha256(zipPath)).toBe(sha256(nativePath))

  const entries = readFileSync(zipPath).toString('latin1')
  for (const name of ['e-commerce-platform/cascade.manifest.json', 'e-commerce-platform/docker-compose.yml', 'e-commerce-platform/src/OrderService/Operations/PlaceOrderHandler.cs']) {
    expect(entries).toContain(name)
  }
  expect(foreign).toEqual([])
})

test('the code blueprint maps components to their files', async ({ page }) => {
  await openGenerate(page, 'E-commerce Platform')
  await showView(page, 'Code Blueprint')

  await page.getByRole('combobox', { name: 'Component' }).click()
  await page.getByRole('option', { name: 'Order Service', exact: true }).click()
  const tree = page.getByRole('tree', { name: 'Generated files' })
  await expect(tree.getByRole('treeitem', { name: 'PaymentService' })).toHaveCount(0)
  await tree.getByRole('button', { name: 'PlaceOrderHandler.cs' }).click()
  await expect(page.getByRole('region', { name: 'Source preview' })).toContainText('implements Order Service')
  await expect(page.getByTestId('code-viewer')).toContainText('OutboxMessages.Add', { timeout: 30_000 })
})

test('an untested combination blocks generation until its fix is applied', async ({ page }) => {
  await openGenerate(page, 'E-commerce Platform')
  await showView(page, 'Dependency Studio')

  await page.getByRole('combobox', { name: 'Logging' }).first().click()
  await page.getByRole('option', { name: 'Serilog', exact: true }).click()
  const blocking = checks(page).getByRole('region', { name: /^Blocking/ })
  await expect(blocking).toContainText('CAS-E306')
  await expect(blocking).toContainText('Combination not tested')
  await blocking.getByRole('button', { name: 'Why it matters' }).first().click()
  await expect(blocking).toContainText('Cascade only generates library combinations that its CI builds, tests and runs end to end.')
  await expect(blocking).toContainText(/Blocks code generation:\s*Yes/)
  await expect(page.getByRole('button', { name: 'Go to export' })).toBeDisabled()

  await showView(page, 'Export')
  await expect(page.getByText('Nothing to describe yet')).toBeVisible()
  await expect(page.getByRole('region', { name: 'What you get' })).toHaveCount(0)
  await showView(page, 'Dependency Studio')
  await blocking.getByRole('button', { name: 'Apply Recommended' }).first().click()
  await expect(checks(page).getByText('Ready to generate.')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('combobox', { name: 'Logging' }).first()).toHaveText(/Built-in ILogger/)
})

test('a cloud target is listed but cannot be chosen', async ({ page }) => {
  await openGenerate(page, 'Notification Hub')

  const azure = page.getByRole('radiogroup', { name: 'Deployment target' }).getByRole('radio', { name: /Azure/ })
  await expect(azure).toHaveAttribute('aria-disabled', 'true')
  await azure.click({ force: true })
  await expect(page.getByRole('radiogroup', { name: 'Deployment target' }).getByRole('radio', { checked: true })).toHaveText(/Local/)
})

test('generate mode has no accessibility violations', async ({ page }) => {
  await openGenerate(page, 'Digital Wallet')
  for (const view of ['Scaffold Studio', 'Dependency Studio', 'Compatibility', 'Export']) {
    await showView(page, view)
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    expect(results.violations, view).toEqual([])
  }
})

test('the export view says what you get, what you still build, what is verified and what needs review', async ({ page }) => {
  await openGenerate(page, 'E-commerce Platform')
  await showView(page, 'Export')

  const section = (name: string) => page.getByRole('region', { name })
  await expect(section('What you get')).toContainText('A transactional outbox in')
  await expect(section('What you get')).toContainText('A YARP gateway with the design\'s routes and rate limit.')
  await expect(section('What you still build')).toContainText('Search the code for the SAMPLE marker.')
  await expect(section('What you still build')).toContainText('Real integrations with Payment Provider.')
  await expect(section('Verified?')).toContainText(/Recommended: verified in Cascade's CI on \d{4}-\d{2}-\d{2}\./)
  await expect(section('Verified?')).toContainText('Your archive itself is not compiled or run')
  await expect(section('Needs review')).toContainText(/Package versions and known advisories are as of \d{4}-\d{2}-\d{2}\./)
  await expect(page.getByRole('heading', { name: 'Limitations' })).toHaveCount(0)
})

test('a style left to the coding agent blocks generation until a style is chosen', async ({ page }) => {
  await openGenerate(page, 'E-commerce Platform')
  const mode = page.getByRole('navigation', { name: 'Mode' })
  await mode.getByRole('link', { name: 'Design' }).click()
  const inspector = page.getByRole('complementary', { name: 'Inspector' })
  await page.getByRole('button', { name: 'Project details', exact: true }).click()
  await expect(inspector.getByTestId('style-provenance')).toHaveText('Filled in by Cascade, not confirmed')
  await inspector.getByRole('button', { name: 'Leave to coding agent' }).click()
  await expect(inspector.getByTestId('style-provenance')).toHaveText('Left to the coding agent')

  await mode.getByRole('link', { name: 'Code scaffold' }).click()
  const blocking = checks(page).getByRole('region', { name: /^Blocking/ })
  await expect(blocking).toContainText('CAS-E207', { timeout: 60_000 })
  await expect(blocking).toContainText('The architecture style is left to the coding agent. Choose a style here to generate code.')
  await expect(page.getByRole('button', { name: 'Go to export' })).toBeDisabled()

  await mode.getByRole('link', { name: 'Design' }).click()
  await page.getByRole('button', { name: 'Project details', exact: true }).click()
  await inspector.getByRole('combobox', { name: 'Style' }).click()
  await page.getByRole('option', { name: 'Event-driven', exact: true }).click()
  await expect(inspector.getByTestId('style-provenance')).toHaveText('Chosen by you')
  await mode.getByRole('link', { name: 'Code scaffold' }).click()
  await expect(checks(page).getByText('Ready to generate.')).toBeVisible({ timeout: 60_000 })
})
