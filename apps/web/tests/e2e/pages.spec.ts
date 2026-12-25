import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Download, type Page } from './test'
import { choosePicker, fromMore, importDocument, settleToasts, tools, viewOption } from './helpers'

// Multi-page projects against the static build with the real engine: page tabs by keyboard, undo
// that crosses pages, accessibility, layout at 320/850/1440 px, and image and plan exports that
// equal the native CLI byte for byte.
const REPO = resolve(import.meta.dirname, '../../../..')
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

interface Json { [key: string]: unknown }

const layoutOf = (nodes: Json[]) => ({ nodes, groups: [], viewport: { x: 0, y: 0, zoom: 1 } })
const note = (id: string, text: string, includeInPlan: boolean) => ({ id, shape: 'note', x: 0, y: 400, width: 160, height: 120, text, includeInPlan })

/**
 * simple-ready with a second architecture page (the orders service and its database), a planning
 * page, and shapes and notes on the overview: the same document the engine's pages tests use.
 * `extraPages` appends planning pages with long names, to load the tab strip.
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
    { id: 'orders', name: 'Orders detail', kind: 'architecture', layout: layoutOf([{ nodeId: 'n-orders', x: 0, y: 0 }, { nodeId: 'n-orders-db', x: 300, y: 0 }]), annotations: [] },
    { id: 'ideas', name: 'Ideas', kind: 'planning', layout: layoutOf([]), annotations: [note('p-note', 'Planning-page note', true)] },
  )
  for (let i = 0; i < extraPages; i++) {
    doc.pages.push({ id: `extra-${i}`, name: `Release ${i + 1} rollout and migration notes`, kind: 'planning', layout: layoutOf([]), annotations: [] })
  }
  return doc
}

const tablist = (page: Page) => page.getByRole('tablist', { name: 'Pages' })
const tab = (page: Page, name: string | RegExp) => tablist(page).getByRole('tab', { name })
/** The page menu on narrow screens; on a phone it is icon-only, so it is found by its name. */
const pageMenu = (page: Page) => page.getByRole('button', { name: /^Page: .*\. Change page$/ })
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

test('page tabs follow the tabs pattern: one tab stop, arrows, Home, End and F2 to rename', async ({ page }) => {
  await open(page)
  await expect(tablist(page).getByRole('tab')).toHaveCount(3)
  const overview = tab(page, 'Overview')
  await expect(overview).toHaveAttribute('aria-selected', 'true')
  // The planning page says what it is to a screen reader, not by its icon alone.
  await expect(tab(page, 'Ideas, planning page')).toHaveAttribute('tabindex', '-1')
  await expect(tab(page, 'Orders detail')).toHaveAttribute('tabindex', '-1')
  await expect(overview).toHaveAttribute('aria-controls', /.+/)

  await overview.focus()
  await page.keyboard.press('ArrowRight')
  await expect(tab(page, 'Orders detail')).toBeFocused()
  await expect(tab(page, 'Orders detail')).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.vue-flow__node-arch')).toHaveCount(2)

  await page.keyboard.press('End')
  await expect(tab(page, /^Ideas/)).toBeFocused()
  await expect(tab(page, /^Ideas/)).toHaveAttribute('aria-selected', 'true')
  await expect(annotations(page)).toHaveCount(1)
  await page.keyboard.press('ArrowRight')
  await expect(overview).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(tab(page, /^Ideas/)).toBeFocused()
  await page.keyboard.press('Home')
  await expect(overview).toBeFocused()
  await expect(overview).toHaveAttribute('aria-selected', 'true')
  await expect(annotations(page)).toHaveCount(4)

  await page.keyboard.press('F2')
  const name = tablist(page).getByRole('textbox', { name: 'Page name' })
  await expect(name).toBeFocused()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('System context')
  await page.keyboard.press('Enter')
  await expect(tab(page, 'System context')).toBeFocused()
  await expect(page.getByRole('status').filter({ hasText: 'Renamed page to System context.' }).first()).toBeAttached()

  // Escape abandons a rename.
  await page.keyboard.press('F2')
  await page.keyboard.type('Discarded')
  await page.keyboard.press('Escape')
  await expect(tab(page, 'System context')).toBeFocused()
})

test('undo crosses pages: it shows the page the edit was made on and reverts it there', async ({ page }) => {
  await open(page)
  await tab(page, 'Orders detail').click()
  await expect(annotations(page)).toHaveCount(0)

  // A sticky note on the detail page; Escape leaves its text editor.
  await tools(page).getByRole('button', { name: 'Sticky note' }).click()
  const pane = page.locator('.vue-flow__pane')
  const box = (await pane.boundingBox())!
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.6)
  await expect(annotations(page)).toHaveCount(1)
  await page.keyboard.press('Escape')

  await tab(page, 'Overview').click()
  await expect(annotations(page)).toHaveCount(4)
  await page.keyboard.press('ControlOrMeta+z')
  await expect(tab(page, 'Orders detail')).toHaveAttribute('aria-selected', 'true')
  await expect(annotations(page)).toHaveCount(0)

  // Redo shows the same page and brings the note back.
  await tab(page, 'Overview').click()
  await page.keyboard.press('Shift+ControlOrMeta+z')
  await expect(tab(page, 'Orders detail')).toHaveAttribute('aria-selected', 'true')
  await expect(annotations(page)).toHaveCount(1)

  // A deleted page comes back with undo, in its place.
  await tablist(page).getByRole('tab', { name: /^Ideas/ }).click()
  await page.getByRole('button', { name: 'Actions for page Ideas' }).click()
  await page.getByRole('menuitem', { name: 'Delete page' }).click()
  await expect(tablist(page).getByRole('tab')).toHaveCount(2)
  await page.keyboard.press('ControlOrMeta+z')
  await expect(tablist(page).getByRole('tab')).toHaveText(['Overview', 'Orders detail', 'Ideas'])
  await expect(tablist(page).getByRole('tab').nth(2)).toHaveAccessibleName('Ideas, planning page')
})

test('after a planning page disables Add, the component picker still opens beside the rail', async ({ page }) => {
  await open(page)
  await tab(page, /^Ideas/).click()
  await expect(choosePicker(page)).toBeDisabled()
  await tab(page, 'Overview').click()
  await expect(choosePicker(page)).toBeEnabled()
  await choosePicker(page).click()
  const picker = page.getByRole('dialog', { name: 'Add component', exact: true })
  await expect(picker).toBeVisible()
  await settle(page)
  const rail = (await tools(page).boundingBox())!
  const trigger = (await choosePicker(page).boundingBox())!
  const box = (await picker.boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(rail.x + rail.width)
  expect(Math.abs(box.y - trigger.y)).toBeLessThanOrEqual(1)
})

test('a project with several pages has no WCAG 2.2 AA violations, with tabs and with the page menu', async ({ page }) => {
  await open(page)
  await tab(page, 'Orders detail').click()
  await expectAccessible(page)
  await tab(page, /^Ideas/).click()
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
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    if (width < 768) {
      await expect(tablist(page)).toHaveCount(0)
      const menu = pageMenu(page)
      await expect(menu).toBeInViewport()
      // With no open issues the bottom bar leaves the switcher its full width: its island clips nothing.
      expect(await page.getByTestId('page-tabs').evaluate(island => island.scrollWidth - island.clientWidth)).toBe(0)
      await menu.click()
      // The last page is reachable in the menu, which fits the screen.
      const last = page.getByRole('menuitemradio', { name: /Release 12 rollout/ })
      await last.scrollIntoViewIfNeeded()
      await expect(last).toBeInViewport()
      const content = await page.getByRole('menu').boundingBox()
      expect(content!.x).toBeGreaterThanOrEqual(0)
      expect(content!.x + content!.width).toBeLessThanOrEqual(width)
      await page.keyboard.press('Escape')
    }
    else {
      const strip = await tablist(page).boundingBox()
      expect(strip!.x).toBeGreaterThanOrEqual(0)
      expect(strip!.x + strip!.width).toBeLessThanOrEqual(width)
      // The tabs scroll inside their strip; the last one comes into view when shown by keyboard.
      await tab(page, 'Overview').focus()
      await page.keyboard.press('End')
      const last = tab(page, /^Release 12 rollout/)
      await expect(last).toBeFocused()
      await expect(last).toBeInViewport()
      await expect(page.getByRole('button', { name: 'Add page' })).toBeInViewport()
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  })
}

test('Escape closes the Add page menu after a long press, and the tooltip stays away', async ({ page }) => {
  await open(page)
  const add = page.getByRole('button', { name: 'Add page', exact: true })
  const menu = page.getByRole('menu')
  await add.hover()
  await page.mouse.down()
  await expect(menu).toBeFocused()
  // Longer than the tooltip waits before it opens.
  await page.waitForTimeout(1_000)
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await page.mouse.up()

  // The tooltip is back for the next hover.
  await page.mouse.move(700, 400)
  await add.hover()
  await expect(page.getByRole('tooltip', { name: 'Add page' })).toHaveCount(1)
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

test('Add page opens on a press even when the button moves before the release', async ({ page }) => {
  await open(page)
  const add = page.getByRole('button', { name: 'Add page', exact: true })
  const menu = page.getByRole('menu')
  const box = (await add.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  // Moves the strip as a late layout change does, so the release lands beside the button.
  await page.getByTestId('page-tabs').evaluate((island) => {
    island.style.translate = '-120px 0'
  })
  await page.mouse.up()
  await expect(menu).toBeVisible()
  // The menu takes focus just after it appears; Escape pressed before that goes elsewhere.
  await expect(menu).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(add).toBeFocused()
  await page.getByTestId('page-tabs').evaluate(island => island.style.removeProperty('translate'))

  // An ordinary click opens it and leaves it open, and so does the keyboard.
  await add.click()
  await expect(menu).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await page.keyboard.press('Enter')
  await expect(menu).toBeVisible()
  await page.keyboard.press('Escape')

  // Two pages added one right after the other, with no wait between them.
  for (const kind of ['Architecture page', 'Planning page']) {
    await add.click()
    await page.getByRole('menuitem', { name: kind }).click()
  }
  await expect(tablist(page).getByRole('tab')).toHaveCount(5)
})

test('image export of one page and of every page equals the native CLI byte for byte', async ({ page }) => {
  test.setTimeout(240_000)
  const doc = await open(page)
  const dir = mkdtempSync(join(tmpdir(), 'cascade-images-'))
  const documentPath = await exportProject(page, dir)

  await tab(page, 'Orders detail').click()
  const svgDownload = page.waitForEvent('download')
  await viewOption(page, 'Export this page as SVG')
  const svg = await save(svgDownload, dir, 'browser.svg')
  expect(svg.suggested).toBe('e-commerce-platform-orders-detail.svg')
  cli('images', documentPath, '--out', join(dir, 'native.svg'), '--page', 'orders')
  expect(sha256(readFileSync(svg.path))).toBe(sha256(readFileSync(join(dir, 'native.svg'))))
  expect(readFileSync(svg.path, 'utf8')).toContain('<svg')

  // A planning page draws its shapes and notes alone.
  await tab(page, /^Ideas/).click()
  const ideasDownload = page.waitForEvent('download')
  await viewOption(page, 'Export this page as SVG')
  const ideas = await save(ideasDownload, dir, 'ideas.svg')
  cli('images', documentPath, '--out', join(dir, 'native-ideas.svg'), '--page', 'ideas')
  expect(sha256(readFileSync(ideas.path))).toBe(sha256(readFileSync(join(dir, 'native-ideas.svg'))))
  expect(readFileSync(ideas.path, 'utf8')).toContain('Planning-page note')

  const pngDownload = page.waitForEvent('download')
  await viewOption(page, 'Export this page as PNG')
  const png = await save(pngDownload, dir, 'browser.png')
  expect(png.suggested).toBe('e-commerce-platform-ideas.png')
  expect(readFileSync(png.path).subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]))

  const zipDownload = page.waitForEvent('download')
  await viewOption(page, 'Export all pages (SVG, ZIP)')
  const zip = await save(zipDownload, dir, 'browser.zip')
  expect(zip.suggested).toBe('e-commerce-platform-pages.zip')
  cli('images', documentPath, '--out', join(dir, 'native.zip'))
  const bytes = readFileSync(zip.path)
  expect(sha256(bytes)).toBe(sha256(readFileSync(join(dir, 'native.zip'))))
  expect(zipEntries(bytes)).toHaveLength(doc.pages.length)
})

test('the plan archive of a multi-page project equals the native CLI and has one diagram per architecture page', async ({ page }) => {
  test.setTimeout(240_000)
  await open(page)
  const dir = mkdtempSync(join(tmpdir(), 'cascade-pages-plan-'))
  const documentPath = await exportProject(page, dir)

  await page.getByTestId('generate-plan').click()
  const dialog = page.getByRole('dialog', { name: 'Generate plan package' })
  const fileName = dialog.getByTestId('plan-file-name')
  await expect(fileName).toHaveText(/\.zip$/, { timeout: 60_000 })
  const listed = await dialog.getByRole('list', { name: 'Technical plan' }).getByRole('listitem').allTextContents()
  expect(listed).toEqual(expect.arrayContaining(['architecture.svg', 'architecture-2.svg']))
  expect(listed.filter(name => name.endsWith('.svg'))).toHaveLength(2)

  const archiveDownload = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'Generate ZIP' }).click()
  const archive = await save(archiveDownload, dir, 'browser.zip')
  cli('plan', documentPath, '--out', join(dir, 'native.zip'))
  const bytes = readFileSync(archive.path)
  expect(sha256(bytes)).toBe(sha256(readFileSync(join(dir, 'native.zip'))))
  const root = (await fileName.textContent())!.replace(/\.zip$/, '')
  expect(zipEntries(bytes).sort()).toEqual(listed.map(name => `${root}/${name}`).sort())
})
