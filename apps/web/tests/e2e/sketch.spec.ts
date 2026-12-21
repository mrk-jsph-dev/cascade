import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { backToProjects, fitCanvas, fromMore, openSidebar, showView, tools } from './helpers'

test('opening and leaving a fresh sketch creates no saved project', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('main').getByRole('link', { name: 'Open the canvas' }).click()
  await expect(page.getByRole('heading', { name: 'Untitled', exact: true })).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await expect(page.getByRole('complementary')).toHaveCount(0)
  await expect(page.getByRole('main')).toHaveCount(1)
  await backToProjects(page)
  await expect(page.getByText('No projects yet')).toBeVisible()
})

test('desktop library and inspector toggle independently without losing canvas state', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  const library = page.getByRole('complementary', { name: 'Components' })
  const inspector = page.getByRole('complementary', { name: 'Details' })
  const add = tools(page).getByRole('button', { name: 'More components', exact: true })

  await expect(library).toBeHidden()
  await expect(inspector).toBeHidden()
  await add.click()
  await library.getByRole('button', { name: /^Add Service / }).click()
  const node = page.locator('.vue-flow__node-arch')
  await expect(node).toHaveCount(1)
  await expect(inspector).toBeHidden()
  const viewport = page.locator('.vue-flow__viewport')
  const transform = await viewport.evaluate(el => (el as HTMLElement).style.transform)
  const details = page.getByRole('button', { name: 'Sidebar', exact: true })
  await details.click()
  await expect(inspector).toBeVisible()
  await expect(library).toBeVisible()
  const name = inspector.getByRole('textbox', { name: 'Name', exact: true })
  await name.fill('')

  await library.getByRole('button', { name: 'Close panel' }).click()
  await expect(library).toBeHidden()
  await expect(inspector).toBeVisible()
  await expect(add).toBeFocused()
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

test('floating sketch tools remain available at tablet and phone widths', async ({ page }) => {
  await page.setViewportSize({ width: 850, height: 800 })
  await page.goto('/app/sketch')
  const add = tools(page).getByRole('button', { name: 'More components', exact: true })
  const library = page.getByRole('dialog', { name: 'Components' })

  await add.click()
  await library.getByRole('button', { name: /^Add Service / }).click()
  // The drawer stays open for further adds until Done.
  await library.getByRole('button', { name: 'Done', exact: true }).click()
  // Connect is in the selected component's panel.
  const connect = page.getByTestId('selection-panel').getByRole('button', { name: 'Connect', exact: true })
  await expect(add).toBeFocused()
  await connect.click()
  await expect(page.getByRole('dialog', { name: 'Connect Service to…' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(connect).toBeFocused()

  await page.setViewportSize({ width: 320, height: 800 })
  await expect(add).toBeVisible()
  await expect(connect).toBeVisible()
  // The header swaps to its compact form from a media query, a frame after the resize.
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await add.click()
  await expect(library.getByRole('searchbox')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(add).toBeFocused()
})

test('a narrow sketch can be saved, connected and reopened while persistence approval is pending', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator.storage, 'persist', {
    value: () => new Promise<boolean>(() => {}),
  }))
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/app/sketch')
  await expect(page.getByRole('heading', { name: 'Untitled', exact: true })).toBeVisible()
  await showView(page, 'Outline')
  const add = tools(page).getByRole('button', { name: 'More components', exact: true })
  const palette = page.getByRole('complementary', { name: 'Components' })

  await add.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Components' })).toBeVisible()
  await expect(palette.getByRole('searchbox')).toBeFocused()
  await palette.getByRole('button', { name: /^Add Service / }).click()
  // The drawer stays open for repeated adds and names what was added.
  await expect(palette.getByTestId('library-added')).toHaveText('Added Service.')
  await palette.getByRole('button', { name: /^Add Database / }).click()
  await expect(palette.getByTestId('library-added')).toHaveText('Added Database.')
  await palette.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(palette).toBeHidden()
  await expect(add).toBeFocused()
  await expect(page).toHaveURL(/\/design$/)

  await page.getByRole('list', { name: 'Components' }).getByRole('button', { name: 'Service', exact: true }).click()
  await page.getByRole('button', { name: 'Connect…', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Connect Service to…' })
  await dialog.getByRole('button', { name: 'Database', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Connections from Service' })).toContainText('SQL → Database')
  await expect(page.getByRole('status').filter({ hasText: /^\s*Saved/ })).toBeVisible()

  await page.reload()
  await expect(page.locator('.vue-flow__node-arch')).toHaveCount(2)
  await expect(page.locator('.vue-flow__edge')).toHaveCount(1)
})

test('reconnects a selected edge using the endpoint picker and undoes the change', async ({ page }) => {
  await page.goto('/app/sketch')
  await expect(page.getByRole('heading', { name: 'Untitled', exact: true })).toBeVisible()
  await showView(page, 'Outline')
  await tools(page).getByRole('button', { name: 'More components', exact: true }).click()
  const palette = page.getByRole('complementary', { name: 'Components' })
  await palette.getByRole('button', { name: /^Add Service / }).click()
  await palette.getByRole('button', { name: /^Add Database / }).click()
  await palette.getByRole('button', { name: /^Add Database / }).click()
  await palette.getByRole('button', { name: 'Close panel' }).click()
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
    layout: { nodes: { x: number, y: number }[] }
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
  await tools(page).getByRole('button', { name: 'More components', exact: true }).click()
  await page.getByRole('button', { name: /^Add Service / }).click()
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
  await tools(page).getByRole('button', { name: 'More components', exact: true }).click()
  // The library loads on first opening; wait for its entries before clicking them synchronously.
  await expect(page.getByRole('complementary', { name: 'Components' }).locator('[data-kind="database"]')).toBeVisible()
  await page.getByRole('complementary', { name: 'Components' }).evaluate((palette) => {
    palette.querySelector<HTMLButtonElement>('[data-kind="service"]')!.click()
    palette.querySelector<HTMLButtonElement>('[data-kind="database"]')!.click()
  })
  await expect(page.getByRole('status').filter({ hasText: /^\s*Saved/ })).toBeVisible()
  await backToProjects(page)
  await expect(page.getByRole('list', { name: 'Projects' }).getByRole('listitem')).toHaveCount(1)
  await page.getByRole('link', { name: 'Untitled', exact: true }).click()
  await expect(page.locator('.vue-flow__node-arch')).toHaveCount(2)
})

test('keyboard rename edits the name on the card while the inspector shows another tab, and keyboard movement persists and undoes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await tools(page).getByRole('button', { name: 'More components', exact: true }).click()
  await page.getByRole('button', { name: /^Add Service / }).click()
  await openSidebar(page, 'Details')
  await page.getByRole('tab', { name: 'Operations' }).click()
  const node = page.locator('.vue-flow__node-arch')
  await node.focus()
  await page.keyboard.press('F2')
  const name = page.getByTestId('canvas-name-field').getByRole('textbox', { name: 'Name of Service' })
  await expect(name).toBeFocused()
  // Escape reverts and returns focus to the card; the inspector keeps its tab.
  await page.keyboard.press('Escape')
  await expect(node).toBeFocused()
  await expect(page.getByRole('tab', { name: 'Operations' })).toHaveAttribute('aria-selected', 'true')

  const initial = (await exportArchitecture(page)).layout.nodes[0]!
  await node.focus()
  await page.keyboard.press('ArrowRight')
  expect((await exportArchitecture(page)).layout.nodes[0]!.x).toBe(initial.x + 10)
  await page.getByRole('button', { name: 'Undo' }).click()
  expect((await exportArchitecture(page)).layout.nodes[0]!.x).toBe(initial.x)
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(page.getByRole('status').filter({ hasText: /^\s*Saved/ })).toBeVisible()
  await page.reload()
  expect((await exportArchitecture(page)).layout.nodes[0]!.x).toBe(initial.x + 10)
})

test('endpoint drops preserve the edge id, support one-step undo, and refuse an incompatible endpoint without flipping or drafting', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await expect(page.getByRole('heading', { name: 'Untitled', exact: true })).toBeVisible()
  await showView(page, 'Outline')
  await tools(page).getByRole('button', { name: 'More components', exact: true }).click()
  const palette = page.getByRole('complementary', { name: 'Components' })
  for (const kind of ['Service', 'Database', 'Service', 'Database']) {
    await palette.getByRole('button', { name: new RegExp(`^Add ${kind} `) }).click()
  }
  await palette.getByRole('button', { name: 'Close panel' }).click()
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

test('a refused pair can be connected as a draft, which stays unsimulated until its kind is chosen', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  const inspector = page.getByRole('complementary', { name: 'Details' })
  await openSidebar(page, 'Details')
  await expect(inspector.getByTestId('style-provenance')).toHaveText('Not chosen yet')
  await expect(inspector.getByTestId('design-readiness')).toContainText('Conceptual draft')

  await showView(page, 'Outline')
  await tools(page).getByRole('button', { name: 'More components', exact: true }).click()
  const palette = page.getByRole('complementary', { name: 'Components' })
  await palette.getByRole('button', { name: /^Add Database / }).click()
  await palette.getByRole('button', { name: /^Add Service / }).click()
  await palette.getByRole('button', { name: 'Close panel' }).click()

  await page.getByRole('list', { name: 'Components' }).getByRole('button', { name: 'Database', exact: true }).click()
  await page.getByRole('button', { name: 'Connect…', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Connect Database to…' })
  await expect(dialog.getByRole('button', { name: 'Service', exact: true })).toBeDisabled()
  await expect(dialog).toContainText('A database has no outgoing connections.')
  await dialog.getByRole('button', { name: 'Connect to Service as a draft' }).click()
  await expect(page.getByRole('list', { name: 'Connections from Database' })).toHaveText('Draft → Service')

  // The inspector stayed open and now shows the new draft.
  await expect(inspector.getByRole('tab', { name: 'Simulation' })).toHaveCount(0)
  await inspector.getByRole('textbox', { name: 'What it means' }).fill('Nightly order export')
  await inspector.getByRole('textbox', { name: 'What it means' }).press('Enter')
  const refine = inspector.getByTestId('refine-draft')
  await expect(refine).toBeDisabled()
  await expect(inspector).toContainText('A database has no outgoing connections.')
  await expect(page.getByRole('status').filter({ hasText: /^\s*Saved/ })).toBeVisible()

  await page.reload()
  await showView(page, 'Canvas')
  await expect(page.locator('.vue-flow__edge')).toHaveAttribute('aria-label', 'Draft connection from Database to Service: Nightly order export, meaning not chosen')
})

test('refining a draft keeps its identity and undoes in one step', async ({ page }) => {
  await page.goto('/app/sketch')
  await showView(page, 'Outline')
  await tools(page).getByRole('button', { name: 'More components', exact: true }).click()
  const palette = page.getByRole('complementary', { name: 'Components' })
  await palette.getByRole('button', { name: /^Add Service / }).click()
  await palette.getByRole('button', { name: /^Add Database / }).click()
  await palette.getByRole('button', { name: 'Close panel' }).click()
  await page.getByRole('list', { name: 'Components' }).getByRole('button', { name: 'Service', exact: true }).click()
  await page.getByRole('button', { name: 'Connect…', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Connect to Database as a draft' }).click()
  const connections = page.getByRole('list', { name: 'Connections from Service' })
  await expect(connections).toHaveText('Draft → Database')

  await openSidebar(page, 'Details')
  const inspector = page.getByRole('complementary', { name: 'Details' })
  await inspector.getByRole('button', { name: 'Make it SQL' }).click()
  await expect(connections).toHaveText('SQL → Database')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(connections).toHaveText('Draft → Database')
})
