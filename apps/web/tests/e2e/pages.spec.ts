import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Download, type Page } from './test'
import { addButton, fromMore, importDocument, openPage, pageAction, pageMenu, settleToasts, tools } from './helpers'

// Multi-page projects against the static build with the real engine: the page menu by keyboard, undo
// that crosses pages, accessibility, layout at 320/850/1440 px, and image and plan exports that
// equal the native CLI byte for byte.
const REPO = resolve(import.meta.dirname, '../../../..')
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

interface Json { [key: string]: unknown }

const layoutOf = (nodes: Json[]) => ({ nodes, groups: [], viewport: { x: 0, y: 0, zoom: 1 } })
const note = (id: string, text: string, includeInPlan: boolean) => ({ id, shape: 'note', x: 0, y: 400, width: 160, height: 120, text, includeInPlan })

/**
 * simple-ready with a second page (the orders service and its database), a page of
 * drawings only, and shapes and notes on the overview: the same document the engine's pages tests use.
 * `extraPages` appends pages with long names, to load the menu.
 */
function multiPage(extraPages = 0): Json & { name: string, pages: Json[] } {
  const doc = JSON.parse(readFileSync(join(REPO, 'packages/model/fixtures/readiness/simple-ready.cascade.json'), 'utf8'))
  const overview = doc.pages[0]
  overview.annotations.push(
    { id: 'a-box', shape: 'rectangle', x: -200, y: -200, width: 120, height: 60, text: 'Edge zone', color: 'blue' },
    { id: 'a-arrow', shape: 'arrow', points: [{ x: 0, y: 0 }, { x: 50, y: 20 }], text: '' },
    note('a-kept', 'Ask ops about the backup window', true),
    note('a-private', 'Private scribble', false),
  )
  doc.pages.push(
    { id: 'orders', name: 'Orders detail', layout: layoutOf([{ nodeId: 'n-orders', x: 0, y: 0 }, { nodeId: 'n-orders-db', x: 300, y: 0 }]), annotations: [] },
    { id: 'ideas', name: 'Ideas', layout: layoutOf([]), annotations: [note('p-note', 'Note on the ideas page', true)] },
  )
  for (let i = 0; i < extraPages; i++) {
    doc.pages.push({ id: `extra-${i}`, name: `Release ${i + 1} rollout and migration notes`, layout: layoutOf([]), annotations: [] })
  }
  return doc
}

/** The names in the open page menu, in their order. */
const listed = (page: Page) => page.getByRole('menuitemradio')
const shows = (page: Page, name: string) => expect(pageMenu(page)).toHaveAccessibleName(`Page: ${name}. Change page`)
const annotations = (page: Page) => page.locator('.vue-flow__node-annotation')

async function open(page: Page, width = 1440, extraPages = 0): Promise<Json & { name: string, pages: Json[] }> {
  await page.setViewportSize({ width, height: 900 })
  const doc = multiPage(extraPages)
  await importDocument(page, doc)
  return doc
}

async function settle(page: Page): Promise<void> {
  await expect.poll(() => page.evaluate(async () => {
    const running = document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity)
    await Promise.all(running.map(animation => animation.finished.catch(() => {})))
    return running.length
  })).toBe(0)
  await settleToasts(page)
}

async function expectAccessible(page: Page, include?: string): Promise<void> {
  await settle(page)
  const builder = new AxeBuilder({ page }).withTags(WCAG)
  const results = await (include ? builder.include(include) : builder).analyze()
  expect(results.violations.map(v => `${v.id} (${v.impact}): ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([])
}

function sha256(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex')
}

/** Entry names of a ZIP, read from its central directory (signature PK\x01\x02, name at offset 46). */
function zipEntries(bytes: Buffer): string[] {
  const names: string[] = []
  for (let i = bytes.indexOf('PK\x01\x02', 0, 'latin1'); i >= 0; i = bytes.indexOf('PK\x01\x02', i + 4, 'latin1')) {
    const length = bytes.readUInt16LE(i + 28)
    names.push(bytes.subarray(i + 46, i + 46 + length).toString('utf8'))
  }
  return names
}

async function save(download: Promise<Download>, dir: string, name: string): Promise<{ path: string, suggested: string }> {
  const file = await download
  const path = join(dir, name)
  await file.saveAs(path)
  return { path, suggested: file.suggestedFilename() }
}

/** Exports the project as the browser holds it, so the CLI reads the very same document. */
async function exportProject(page: Page, dir: string): Promise<string> {
  const download = page.waitForEvent('download')
  await fromMore(page, 'Export project')
  return (await save(download, dir, 'project.cascade.json')).path
}

function cli(...args: string[]): void {
  execFileSync('dotnet', ['run', '--project', join(REPO, 'engine/src/Cascade.Cli'), '-c', 'Release', '--', ...args], { stdio: 'pipe' })
}

test('the page menu works from the keyboard: change, rename, move and delete pages', async ({ page }) => {
  await open(page)
  await pageMenu(page).focus()
  await page.keyboard.press('Enter')
  await expect(listed(page)).toHaveText(['Overview', 'Orders detail', 'Ideas'])
  await expect(listed(page).first()).toBeChecked()
  await expect(listed(page).first()).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await shows(page, 'Orders detail')
  await expect(pageMenu(page)).toBeFocused()
  await expect(page.locator('.vue-flow__node-arch')).toHaveCount(2)

  await pageAction(page, 'Rename page…')
  const dialog = page.getByRole('dialog', { name: 'Rename page' })
  await expect(dialog.getByRole('textbox')).toBeFocused()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Orders and stock')
  await page.keyboard.press('Enter')
  await shows(page, 'Orders and stock')
  await expect(dialog).toHaveCount(0)
  await expect(pageMenu(page)).toBeFocused()

  await pageAction(page, 'Move up')
  await pageMenu(page).click()
  await expect(listed(page)).toHaveText(['Orders and stock', 'Overview', 'Ideas'])
  await page.keyboard.press('Escape')

  // Down to one page the menu goes away, and focus stays beside where it was.
  await pageAction(page, 'Delete page')
  await expect(annotations(page)).not.toHaveCount(0)
  await pageAction(page, 'Delete page')
  await expect(pageMenu(page)).toHaveCount(0)
  await expect(page.getByTestId('project-menu')).toBeFocused()
})

test('undo crosses pages: it shows the page the edit was made on and reverts it there', async ({ page }) => {
  await open(page)
  await openPage(page, 'Orders detail')
  await expect(annotations(page)).toHaveCount(0)

  // A sticky note on the detail page; Escape leaves its text editor.
  await tools(page).getByRole('button', { name: 'Note', exact: true }).click()
  const pane = page.locator('.vue-flow__pane')
  const box = (await pane.boundingBox())!
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.6)
  await expect(annotations(page)).toHaveCount(1)
  await page.keyboard.press('Escape')

  await openPage(page, 'Overview')
  await expect(annotations(page)).toHaveCount(4)
  await page.keyboard.press('ControlOrMeta+z')
  await shows(page, 'Orders detail')
  await expect(annotations(page)).toHaveCount(0)

  // Redo shows the same page and brings the note back.
  await openPage(page, 'Overview')
  await page.keyboard.press('Shift+ControlOrMeta+z')
  await shows(page, 'Orders detail')
  await expect(annotations(page)).toHaveCount(1)

  // A deleted page comes back with undo, in its place.
  await openPage(page, 'Ideas')
  await pageAction(page, 'Delete page')
  await expect(pageMenu(page)).not.toHaveAccessibleName(/Ideas/)
  await page.keyboard.press('ControlOrMeta+z')
  await shows(page, 'Ideas')
  await pageMenu(page).click()
  await expect(listed(page)).toHaveText(['Overview', 'Orders detail', 'Ideas'])
})

test('the Add list opens above the toolbar, inside the window, on every page', async ({ page }) => {
  await open(page)
  for (const name of ['Ideas', 'Overview']) {
    await openPage(page, name)
    await expect(addButton(page)).toBeEnabled()
    await addButton(page).click()
    const list = page.getByTestId('add-list')
    await expect(list).toBeVisible()
    await settle(page)
    const toolbar = (await tools(page).boundingBox())!
    const box = (await list.boundingBox())!
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.y + box.height).toBeLessThanOrEqual(toolbar.y)
    await page.keyboard.press('Escape')
    await expect(list).toBeHidden()
  }
})

test('a project with several pages has no WCAG 2.2 AA violations, at any width', async ({ page }) => {
  await open(page)
  await openPage(page, 'Orders detail')
  await expectAccessible(page)
  await openPage(page, 'Ideas')
  await expectAccessible(page)

  await page.setViewportSize({ width: 320, height: 800 })
  const menu = pageMenu(page)
  await expect(menu).toBeVisible()
  await expect(menu).toHaveAccessibleName('Page: Ideas. Change page')
  await expectAccessible(page)
  await menu.click()
  await expect(page.getByRole('menuitemradio', { name: /Orders detail/ })).toBeVisible()
  // The open menu is modal: the rest of the page is aria-hidden and inert, so only the menu is audited.
  await expectAccessible(page, '[role="menu"]')
  await page.getByRole('menuitemradio', { name: /Orders detail/ }).click()
  await expect(menu).toHaveAccessibleName('Page: Orders detail. Change page')
})

for (const width of [320, 850, 1440]) {
  test(`at ${width} px, many long page names stay on screen without horizontal scroll`, async ({ page }) => {
    await open(page, width, 12)
    await expect(pageMenu(page)).toBeInViewport({ ratio: 1 })
    await pageMenu(page).click()
    // The last page is reachable in the menu, which fits the screen.
    const last = listed(page).filter({ hasText: 'Release 12 rollout' })
    await last.scrollIntoViewIfNeeded()
    await expect(last).toBeInViewport()
    const content = (await page.getByRole('menu').boundingBox())!
    expect(content.x).toBeGreaterThanOrEqual(0)
    expect(content.x + content.width).toBeLessThanOrEqual(width)
    await last.click()
    await shows(page, 'Release 12 rollout and migration notes')
    await expect(pageMenu(page)).toBeInViewport({ ratio: 1 })
    await expect(page.getByTestId('generate-plan')).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  })
}

test('Add page adds an empty page at once and shows it, also twice in a row', async ({ page }) => {
  await open(page)
  for (const name of ['Page 4', 'Page 5']) {
    await fromMore(page, 'Add page')
    await shows(page, name)
    await expect(page.locator('.vue-flow__node')).toHaveCount(0)
  }
  await pageMenu(page).click()
  await expect(listed(page)).toHaveCount(5)
})

test('Escape closes a tooltip on the Design page and still clears the selection', async ({ page }) => {
  await open(page)
  const tooltip = page.getByRole('tooltip')
  const card = page.locator('.vue-flow__node-arch').first()
  await card.click()
  await expect(card).toHaveClass(/selected/)
  const options = page.getByRole('button', { name: 'View options' })
  await options.hover()
  await expect(tooltip).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(tooltip).toHaveCount(0)
  await expect(card).not.toHaveClass(/selected/)

  // The reason of a disabled action, reached with the keyboard.
  await page.mouse.move(700, 400)
  await options.focus()
  await page.keyboard.press('Tab')
  for (let i = 0; i < 6 && await tooltip.filter({ hasText: 'Nothing to' }).count() === 0; i++) await page.keyboard.press('Tab')
  await expect(tooltip.filter({ hasText: 'Nothing to' })).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(tooltip).toHaveCount(0)
})

test('image export of one page and of every page equals the native CLI byte for byte', async ({ page }) => {
  test.setTimeout(240_000)
  const doc = await open(page)
  const dir = mkdtempSync(join(tmpdir(), 'cascade-images-'))
  const documentPath = await exportProject(page, dir)

  await openPage(page, 'Orders detail')
  const svgDownload = page.waitForEvent('download')
  await fromMore(page, 'Export this page as SVG')
  const svg = await save(svgDownload, dir, 'browser.svg')
  expect(svg.suggested).toBe('e-commerce-platform-orders-detail.svg')
  cli('images', documentPath, '--out', join(dir, 'native.svg'), '--page', 'orders')
  expect(sha256(readFileSync(svg.path))).toBe(sha256(readFileSync(join(dir, 'native.svg'))))
  expect(readFileSync(svg.path, 'utf8')).toContain('<svg')

  // A page without parts draws its shapes and notes alone.
  await openPage(page, 'Ideas')
  const ideasDownload = page.waitForEvent('download')
  await fromMore(page, 'Export this page as SVG')
  const ideas = await save(ideasDownload, dir, 'ideas.svg')
  cli('images', documentPath, '--out', join(dir, 'native-ideas.svg'), '--page', 'ideas')
  expect(sha256(readFileSync(ideas.path))).toBe(sha256(readFileSync(join(dir, 'native-ideas.svg'))))
  expect(readFileSync(ideas.path, 'utf8')).toContain('Note on the ideas')

  const pngDownload = page.waitForEvent('download')
  await fromMore(page, 'Export this page as PNG')
  const png = await save(pngDownload, dir, 'browser.png')
  expect(png.suggested).toBe('e-commerce-platform-ideas.png')
  expect(readFileSync(png.path).subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]))

  const zipDownload = page.waitForEvent('download')
  await fromMore(page, 'Export all pages (SVG, ZIP)')
  const zip = await save(zipDownload, dir, 'browser.zip')
  expect(zip.suggested).toBe('e-commerce-platform-pages.zip')
  cli('images', documentPath, '--out', join(dir, 'native.zip'))
  const bytes = readFileSync(zip.path)
  expect(sha256(bytes)).toBe(sha256(readFileSync(join(dir, 'native.zip'))))
  expect(zipEntries(bytes)).toHaveLength(doc.pages.length)
})

test('the plan archive of a multi-page project equals the native CLI and has one diagram per page with parts', async ({ page }) => {
  test.setTimeout(240_000)
  await open(page)
  const dir = mkdtempSync(join(tmpdir(), 'cascade-pages-plan-'))

  await page.getByTestId('generate-plan').click()
  const dialog = page.getByRole('dialog', { name: /^Generate plan$/ })
  // The box drawn on the overview has no type yet; leaving it out is one of the answers.
  await dialog.getByRole('button', { name: 'Leave out' }).click()
  const fileName = dialog.getByTestId('plan-file-name')
  await expect(fileName).toHaveText(/\.zip$/, { timeout: 60_000 })
  const listed = await dialog.getByRole('list', { name: 'Files in the ZIP' }).getByRole('listitem').allTextContents()
  expect(listed).toEqual(expect.arrayContaining(['architecture.svg', 'architecture-2.svg']))
  expect(listed.filter(name => name.endsWith('.svg'))).toHaveLength(2)

  const root = (await fileName.textContent())!.replace(/\.zip$/, '')
  const archiveDownload = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'Generate ZIP' }).click()
  const archive = await save(archiveDownload, dir, 'browser.zip')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  // The answer is part of the project, so the file for the native CLI is exported after it.
  const documentPath = await exportProject(page, dir)
  cli('plan', documentPath, '--out', join(dir, 'native.zip'))
  const bytes = readFileSync(archive.path)
  expect(sha256(bytes)).toBe(sha256(readFileSync(join(dir, 'native.zip'))))
  expect(zipEntries(bytes).sort()).toEqual(listed.map(name => `${root}/${name}`).sort())
})
