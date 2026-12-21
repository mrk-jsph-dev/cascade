import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { fromMore, importDocument } from './helpers'

// Plan package export from the Design workspace, against the static build with the real engine.
// The browser archive must be byte-identical to `cascade plan` for the same document, and the
// dialog must list exactly the files the archive contains.
const REPO = resolve(import.meta.dirname, '../../../..')
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const FILE_NAME = 'digital-wallet-technical-and-non-functional-plan.zip'

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Generate plan package' })

async function openWallet(page: Page, width = 1440): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/templates')
  await page.getByRole('article', { name: 'Digital Wallet' }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Digital Wallet' })).toBeVisible()
}

async function expectAccessible(page: Page, selector: string): Promise<void> {
  // The dialog fades and zooms in; axe blends colors through opacity, so wait for it to settle.
  await expect.poll(() => page.evaluate(async () => {
    const running = document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity)
    await Promise.all(running.map(animation => animation.finished.catch(() => {})))
    return running.length
  })).toBe(0)
  const results = await new AxeBuilder({ page }).include(selector).withTags(WCAG).analyze()
  expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([])
}

function sha256(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

/** Entry names of a ZIP, read from its central directory (signature PK\x01\x02, name at offset 46). */
function zipEntries(path: string): string[] {
  const bytes = readFileSync(path)
  const names: string[] = []
  for (let i = bytes.indexOf('PK\x01\x02', 0, 'latin1'); i >= 0; i = bytes.indexOf('PK\x01\x02', i + 4, 'latin1')) {
    const length = bytes.readUInt16LE(i + 28)
    names.push(bytes.subarray(i + 46, i + 46 + length).toString('utf8'))
  }
  return names
}

test('the browser plan archive matches the native CLI byte for byte and the dialog lists its files', async ({ page }) => {
  test.setTimeout(240_000)
  const foreign: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (['http:', 'https:'].includes(url.protocol) && url.origin !== 'http://localhost:4173') foreign.push(request.url())
  })
  await openWallet(page)

  const dir = mkdtempSync(join(tmpdir(), 'cascade-plan-'))
  const exported = page.waitForEvent('download')
  await fromMore(page, 'Export project')
  const documentPath = join(dir, 'wallet.cascade.json')
  await (await exported).saveAs(documentPath)

  const opener = page.getByTestId('generate-plan')
  await opener.click()
  await expect(dialog(page)).toBeVisible()
  await expect(dialog(page).getByTestId('plan-file-name')).toHaveText(FILE_NAME, { timeout: 60_000 })
  await expect(dialog(page).getByTestId('plan-readiness')).toContainText(/Ready for planning|Draft/)
  await expect(dialog(page).getByTestId('plan-summary')).toHaveText(/open decisions? included|No open decisions|delegated/)
  for (const name of ['Infrastructure template', 'Pipeline template']) {
    await expect(dialog(page).getByRole('checkbox', { name })).toBeDisabled()
  }
  await expect(dialog(page).getByText('No account or API key required')).toBeVisible()
  const listed = await dialog(page).getByRole('list', { name: 'Technical plan' }).getByRole('listitem').allTextContents()
  expect(listed.slice(0, 3)).toEqual(['README.md', 'PLAN-PROMPT.md', 'technical-design.md'])
  expect(listed).toContain('architecture.json')
  await expectAccessible(page, '[role="dialog"]')

  const download = page.waitForEvent('download')
  await dialog(page).getByRole('button', { name: 'Generate ZIP' }).click()
  const archive = await download
  expect(archive.suggestedFilename()).toBe(FILE_NAME)
  const zipPath = join(dir, 'browser.zip')
  await archive.saveAs(zipPath)
  await expect(dialog(page).getByTestId('plan-sha256')).toHaveText(`SHA-256 ${sha256(zipPath)}`)

  const nativePath = join(dir, 'native.zip')
  execFileSync('dotnet', ['run', '--project', join(REPO, 'engine/src/Cascade.Cli'), '-c', 'Release', '--', 'plan', documentPath, '--out', nativePath], { stdio: 'pipe' })
  expect(sha256(zipPath)).toBe(sha256(nativePath))

  const root = FILE_NAME.replace(/\.zip$/, '')
  expect(zipEntries(zipPath).sort()).toEqual(listed.map(name => `${root}/${name}`).sort())
  expect(foreign).toEqual([])

  await page.keyboard.press('Escape')
  await expect(dialog(page)).toBeHidden()
  await expect(opener).toBeFocused()
})

test('Design review opens the export, and Cancel returns focus to it', async ({ page }) => {
  await openWallet(page)
  await page.getByRole('button', { name: /^Design review/ }).first().click()
  const review = page.getByRole('complementary', { name: 'Design review' })
  const button = review.getByRole('button', { name: 'Generate plan' })
  await expect(button).toBeEnabled()
  await button.click()
  await expect(dialog(page).getByTestId('plan-file-name')).toHaveText(FILE_NAME, { timeout: 60_000 })
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog(page)).toBeHidden()
  await expect(button).toBeFocused()
})

test('at 320 px the export fills the screen without horizontal scroll and the code scaffold stays reachable', async ({ page }) => {
  await openWallet(page, 320)
  await page.getByTestId('project-menu').click()
  await expect(page.getByRole('menuitem', { name: 'Code scaffold' })).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByTestId('generate-plan').click()
  await expect(dialog(page).getByTestId('plan-file-name')).toHaveText(FILE_NAME, { timeout: 60_000 })
  const box = await dialog(page).boundingBox()
  expect(box?.width).toBeLessThanOrEqual(320)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await dialog(page).getByRole('button', { name: 'Generate ZIP' }).scrollIntoViewIfNeeded()
  await expect(dialog(page).getByRole('button', { name: 'Generate ZIP' })).toBeInViewport()
  await expectAccessible(page, '[role="dialog"]')
})

test('a contradiction blocks the package, explains why, and still exports the design with its viewport reset', async ({ page }) => {
  // Two operations of one service answering the same route: a model contradiction (CAS-E009) that
  // the document format itself allows, so the import accepts it.
  const doc = JSON.parse(readFileSync(join(REPO, 'packages/model/fixtures/readiness/simple-ready.cascade.json'), 'utf8'))
  const orders = doc.nodes.find((node: { id: string }) => node.id === 'n-orders')
  orders.spec.operations[1].trigger = { ...orders.spec.operations[1].trigger, method: 'POST', path: '/orders' }
  doc.layout.viewport = { x: 120, y: -40, zoom: 1.5 }
  await importDocument(page, doc)

  await page.getByTestId('generate-plan').click()
  const blocked = dialog(page).getByRole('alert')
  await expect(blocked).toContainText('You can still export the design itself as architecture.json.', { timeout: 60_000 })
  await expect(dialog(page).getByTestId('plan-readiness')).toContainText('Blocked')
  const generate = dialog(page).getByRole('button', { name: 'Generate ZIP' })
  await expect(generate).toBeDisabled()
  const reason = (await blocked.locator('p').first().textContent())?.trim() ?? ''
  expect(reason.length).toBeGreaterThan(0)
  await expect(generate).toHaveAccessibleDescription(reason)
  await expect(dialog(page).getByTestId('plan-file-name')).toHaveCount(0)
  await expectAccessible(page, '[role="dialog"]')

  const download = page.waitForEvent('download')
  await blocked.getByRole('button', { name: 'Export architecture.json' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('architecture.json')
  const path = join(mkdtempSync(join(tmpdir(), 'cascade-plan-')), 'architecture.json')
  await file.saveAs(path)
  const exported = JSON.parse(readFileSync(path, 'utf8'))
  expect(exported.layout.viewport).toEqual({ x: 0, y: 0, zoom: 1 })
  expect(exported.nodes).toEqual(doc.nodes)
  expect(exported.design).toEqual(doc.design)
})

test('at 850 px the export works by keyboard alone: focus stays in the dialog and Escape returns it', async ({ page, browserName }) => {
  await openWallet(page, 850)
  const opener = page.getByTestId('generate-plan')
  await opener.focus()
  await page.keyboard.press('Enter')
  await expect(dialog(page).getByTestId('plan-file-name')).toHaveText(FILE_NAME, { timeout: 60_000 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(850)
  await expectAccessible(page, '[role="dialog"]')

  // WebKit follows the macOS Tab model, where plain Tab skips buttons and the dialog's focus scope
  // only wraps at its edges, so the Tab cycle is asserted in the other engines.
  if (browserName !== 'webkit') {
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab')
      expect(await dialog(page).evaluate(el => el.contains(document.activeElement))).toBe(true)
    }
  }
  const download = page.waitForEvent('download')
  await dialog(page).getByRole('button', { name: 'Generate ZIP' }).focus()
  await page.keyboard.press('Enter')
  expect((await download).suggestedFilename()).toBe(FILE_NAME)
  await expect(dialog(page).getByTestId('plan-sha256')).toBeVisible()

  // Tabbing over the disabled artifact rows opens their reason tooltips; Escape closes the
  // innermost layer first, so the dialog closes once no tooltip is left open.
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toBeHidden()
  await expect(opener).toBeFocused()
})
