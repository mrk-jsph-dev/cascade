import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from './test'
import { addButton, backToProjects, drag, fitCanvas, fromMore, openSidebar, place, showView } from './helpers'

test('opening and leaving a new canvas creates no saved project', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('main').getByRole('link', { name: 'Open the canvas' }).first().click()
  await expect(page.getByRole('heading', { name: 'Untitled', exact: true })).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await expect(page.getByRole('complementary')).toHaveCount(0)
  await expect(page.getByRole('main')).toHaveCount(1)
  await backToProjects(page)
  await expect(page.getByRole('heading', { name: 'Nothing here yet' })).toBeVisible()
})

test('the sidebar opens and closes without losing canvas state or a half-typed name', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  const inspector = page.getByRole('complementary', { name: 'Details' })
  await expect(inspector).toBeHidden()
  await place(page, 'Service')
  const node = page.locator('.vue-flow__node-arch')
  await expect(node).toHaveCount(1)
  await expect(inspector).toBeHidden()
  const viewport = page.locator('.vue-flow__viewport')
  const transform = await viewport.evaluate(el => (el as HTMLElement).style.transform)
  const details = page.getByRole('button', { name: 'Sidebar', exact: true })
  await details.click()
  await expect(inspector).toBeVisible()
  const name = inspector.getByRole('textbox', { name: 'Name', exact: true })
  await name.fill('')

  await inspector.getByRole('button', { name: 'Close panel' }).click()
  await expect(inspector).toBeHidden()
  await expect(details).toBeFocused()
  await details.click()
  await expect(name).toHaveValue('')
  await expect(name).toHaveAttribute('aria-invalid', 'true')
  await name.focus()
  await page.keyboard.press('Escape')
  await expect(inspector).toBeHidden()
  await expect(details).toBeFocused()
  await details.click()
  await expect(name).toHaveValue('')
  await expect(node).toHaveCount(1)
  expect(await viewport.evaluate(el => (el as HTMLElement).style.transform)).toBe(transform)
})

test('the canvas tools remain available at tablet and phone widths', async ({ page }) => {
  await page.setViewportSize({ width: 850, height: 800 })
  await page.goto('/app/sketch')
  await place(page, 'Service')
  // Connect is in the selected component's panel.
  const connect = page.getByTestId('selection-panel').getByRole('button', { name: 'Connect', exact: true })
  await connect.click()
  await expect(page.getByRole('dialog', { name: 'Connect Service to…' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(connect).toBeFocused()

  await page.setViewportSize({ width: 320, height: 800 })
  await expect(addButton(page)).toBeVisible()
  await expect(connect).toBeVisible()
  // The header swaps to its compact form from a media query, a frame after the resize.
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await addButton(page).click()
  await expect(page.getByRole('combobox', { name: 'Search everything you can add' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(addButton(page)).toBeFocused()
})

test('a narrow canvas can be saved, connected and reopened while persistence approval is pending', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator.storage, 'persist', {
    value: () => new Promise<boolean>(() => {}),
  }))
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/app/sketch')
  await expect(page.getByRole('heading', { name: 'Untitled', exact: true })).toBeVisible()
  await place(page, 'Service')
  await place(page, 'Database')
  await expect(page).toHaveURL(/\/design$/)
  await showView(page, 'Outline')

  await page.getByRole('list', { name: 'Components' }).getByRole('button', { name: 'Service', exact: true }).click()
  await page.getByRole('button', { name: 'Connect…', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Connect Service to…' })
  await dialog.getByRole('button', { name: 'Database', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Connections from Service' })).toContainText('SQL → Database')
  await expect(page.getByRole('status').filter({ hasText: /^\s*Saved/ })).toBeAttached()

  await page.reload()
  await expect(page.locator('.vue-flow__node-arch')).toHaveCount(2)
  await expect(page.locator('.vue-flow__edge')).toHaveCount(1)
})

test('reconnects a selected edge using the endpoint picker and undoes the change', async ({ page }) => {
  await page.goto('/app/sketch')
  await expect(page.getByRole('heading', { name: 'Untitled', exact: true })).toBeVisible()
  await place(page, 'Service')
  await place(page, 'Database')
  await place(page, 'Database')
  await showView(page, 'Outline')
  const components = page.getByRole('list', { name: 'Components' })
  await components.getByRole('button', { name: 'Service', exact: true }).click()
  await page.getByRole('button', { name: 'Connect…', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Database', exact: true }).click()
  await openSidebar(page, 'Details')
  await page.getByRole('button', { name: 'Change target', exact: true }).click()
  await page.getByRole('dialog', { name: 'Change target' }).getByRole('button', { name: 'Database 2' }).click()
  const connections = page.getByRole('list', { name: 'Connections from Service' })
  await expect(connections).toHaveText('SQL → Database 2')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(connections).toHaveText('SQL → Database')
})

async function exportArchitecture(page: Page) {
  const pendingDownload = page.waitForEvent('download')
  await fromMore(page, 'Export project')
  const download = await pendingDownload
  return JSON.parse(await readFile((await download.path())!, 'utf8')) as {
    nodes: { kind: string }[]
    pages: { layout: { nodes: { x: number, y: number }[] } }[]
  }
}

test('a failed first write allows export and explicit retry without duplicate project records', async ({ page }) => {
  await page.addInitScript(() => {
    const original = IDBObjectStore.prototype.add
    let allow = false
    window.addEventListener('allow-project-write', () => {
      allow = true
    })
    IDBObjectStore.prototype.add = function (...args) {
      if (!allow && this.name === 'documents') throw new DOMException('Test write failure', 'QuotaExceededError')
      return original.apply(this, args)
    }
  })
  await page.goto('/app/sketch')
  await place(page, 'Service')
  // The failure needs the room beside the project's name, so the toolbar moves below it.
  await page.setViewportSize({ width: 1280, height: 800 })
  const retry = page.getByRole('button', { name: 'Retry save' })
  await expect(retry).toBeVisible()
  const backup = await exportArchitecture(page)
  expect(backup.nodes.map(node => node.kind)).toEqual(['service'])
  await page.evaluate(() => window.dispatchEvent(new Event('allow-project-write')))
  await retry.click()
  await expect(page).toHaveURL(/\/design$/)
  await backToProjects(page)
  await expect(page.getByRole('list', { name: 'Projects' }).getByRole('listitem')).toHaveCount(1)
  await page.getByRole('link', { name: 'Untitled', exact: true }).click()
  await expect(page.locator('.vue-flow__node-arch')).toHaveCount(1)
})

test('multiple placements during the initial save reopen as one project', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await expect(page.getByTestId('canvas-empty')).toBeVisible()
  // The second box follows at once, while the first one is still being saved.
  await page.keyboard.press('b')
  await drag(page, { x: 500, y: 300 }, { x: 640, y: 380 })
  await page.keyboard.press('Escape')
  await page.keyboard.press('b')
  await drag(page, { x: 800, y: 300 }, { x: 940, y: 380 })
  await expect(page.getByRole('status').filter({ hasText: /^\s*Saved/ })).toBeAttached()
  await backToProjects(page)
  await expect(page.getByRole('list', { name: 'Projects' }).getByRole('listitem')).toHaveCount(1)
  await page.getByRole('link', { name: 'Untitled', exact: true }).click()
  await expect(page.locator('.vue-flow__node-annotation')).toHaveCount(2)
})

test('keyboard rename edits the name on the card while the inspector shows another tab, and keyboard movement persists and undoes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await place(page, 'Service')
  await openSidebar(page, 'Details')
  await page.getByRole('tab', { name: 'More details' }).click()
  const node = page.locator('.vue-flow__node-arch')
  await node.focus()
  await page.keyboard.press('F2')
  const name = page.getByTestId('canvas-name-field').getByRole('textbox', { name: 'Name of Service' })
  await expect(name).toBeFocused()
  // Escape reverts and returns focus to the card; the inspector keeps its tab.
  await page.keyboard.press('Escape')
  await expect(node).toBeFocused()
  await expect(page.getByRole('tab', { name: 'More details' })).toHaveAttribute('aria-selected', 'true')

  const initial = (await exportArchitecture(page)).pages[0]!.layout.nodes[0]!
  await node.focus()
  await page.keyboard.press('ArrowRight')
  expect((await exportArchitecture(page)).pages[0]!.layout.nodes[0]!.x).toBe(initial.x + 10)
  await page.getByRole('button', { name: 'Undo' }).click()
  expect((await exportArchitecture(page)).pages[0]!.layout.nodes[0]!.x).toBe(initial.x)
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(page.getByRole('status').filter({ hasText: /^\s*Saved/ })).toBeAttached()
  await page.reload()
  expect((await exportArchitecture(page)).pages[0]!.layout.nodes[0]!.x).toBe(initial.x + 10)
})

test('endpoint drops preserve the edge id, support one-step undo, and refuse an incompatible endpoint without flipping or drafting', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await expect(page.getByRole('heading', { name: 'Untitled', exact: true })).toBeVisible()
  for (const kind of ['Service', 'Database', 'Service', 'Database']) await place(page, kind)
  await showView(page, 'Outline')
  await page.getByRole('list', { name: 'Components' }).getByRole('button', { name: 'Service', exact: true }).click()
  await page.getByRole('button', { name: 'Connect…', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Database', exact: true }).click()
  await showView(page, 'Canvas')
  await fitCanvas(page)

  const edge = page.locator('.vue-flow__edge')
  const id = await edge.getAttribute('data-id')
  const originalLabel = 'SQL connection from Service to Database'
  for (const [end, target, label] of [
    ['target', 'Database 2', 'SQL connection from Service to Database 2'],
    ['source', 'Service 2', 'SQL connection from Service 2 to Database'],
    ['target', 'Service 2', originalLabel],
  ] as const) {
    const center = await edge.locator('path.vue-flow__edge-path').evaluate((path) => {
      const svg = path as SVGPathElement
      const point = svg.getPointAtLength(svg.getTotalLength() / 2).matrixTransform(svg.getScreenCTM()!)
      return { x: point.x, y: point.y }
    })
    await page.mouse.click(center.x, center.y)
    await expect(edge).toHaveClass(/selected/)
    const updater = edge.locator(`.vue-flow__edgeupdater-${end}`)
    const destination = page.locator('.vue-flow__node-arch').filter({ has: page.getByText(target, { exact: true }) })
    const from = (await updater.boundingBox())!
    const to = (await destination.boundingBox())!
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
    await page.mouse.down()
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 })
    await page.mouse.up()
    await expect(edge).toHaveCount(1)
    await expect(edge).toHaveAttribute('data-id', id!)
    await expect(edge).toHaveAttribute('aria-label', label)
    if (label === originalLabel) {
      await expect(page.getByText('These endpoints use a different connection type.', { exact: true })).toBeVisible()
    }
    else {
      await page.getByRole('button', { name: 'Undo' }).click()
      await expect(edge).toHaveAttribute('aria-label', originalLabel)
    }
  }
})

test('a pair with no connection kind joins as a draft, which keeps what it means', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  const inspector = page.getByRole('complementary', { name: 'Details' })
  await openSidebar(page, 'Details')
  await inspector.getByRole('tab', { name: 'More details' }).click()
  await expect(inspector.getByTestId('style-provenance')).toHaveText('Not chosen yet')

  await place(page, 'Database')
  await place(page, 'Cache')
  await showView(page, 'Outline')

  await page.getByRole('list', { name: 'Components' }).getByRole('button', { name: 'Database', exact: true }).click()
  await page.getByRole('button', { name: 'Connect…', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Connect Database to…' })
  await dialog.getByRole('button', { name: 'Cache', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Connections from Database' })).toHaveText('Draft → Cache')

  // The inspector stayed open and now shows the new draft.
  await inspector.getByRole('textbox', { name: 'What it means' }).fill('Nightly order export')
  await inspector.getByRole('textbox', { name: 'What it means' }).press('Enter')
  const refine = inspector.getByTestId('refine-draft')
  await expect(refine).toBeDisabled()
  await expect(inspector).toContainText('A database has no outgoing connections.')
  await expect(page.getByRole('status').filter({ hasText: /^\s*Saved/ })).toBeAttached()

  await page.reload()
  await showView(page, 'Canvas')
  await expect(page.locator('.vue-flow__edge')).toHaveAttribute('aria-label', 'Draft connection from Database to Cache: Nightly order export, meaning not chosen')
})

test('giving a draft its kind keeps its identity and undoes in one step', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await place(page, 'Database')
  await place(page, 'Cache')
  await showView(page, 'Outline')
  const components = page.getByRole('list', { name: 'Components' })
  await components.getByRole('button', { name: 'Database', exact: true }).click()
  await page.getByRole('button', { name: 'Connect…', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cache', exact: true }).click()
  const connections = page.getByRole('list', { name: 'Connections from Database' })
  await expect(connections).toHaveText('Draft → Cache')

  // A service can use a cache, so with another type the draft has a kind to take.
  await components.getByRole('button', { name: 'Database', exact: true }).click()
  const inspector = await openSidebar(page, 'Details')
  await inspector.getByRole('combobox', { name: 'Type', exact: true }).click()
  await page.getByRole('option', { name: 'Service', exact: true }).click()
  await inspector.getByRole('button', { name: 'Change to Service' }).click()
  await connections.getByRole('button').click()
  await inspector.getByRole('button', { name: /^Make it / }).click()
  await expect(connections).not.toContainText('Draft')
  await expect(connections).toContainText('→ Cache')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(connections).toHaveText('Draft → Cache')
})
