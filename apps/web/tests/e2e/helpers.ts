import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { expect, type Locator, type Page } from './test'

const require = createRequire(import.meta.url)

/** The Design editor's toolbar: Select, Pan, the drawing tools, Keep and Add. */
export const tools = (page: Page): Locator => page.getByRole('toolbar', { name: 'Canvas tools' })

/**
 * Opens the Design editor's sidebar at `tab`. The Review tab can carry a count, such as
 * "Review (3)", so the names match by prefix.
 */
export async function openSidebar(page: Page, tab: 'Details' | 'Review'): Promise<Locator> {
  // On a narrow screen the open sidebar is a drawer, which leaves nothing else to press.
  if (!(await page.locator('#design-details').isVisible())) await page.getByRole('button', { name: 'Sidebar', exact: true }).click()
  const tabButton = page.getByRole('tablist', { name: 'Sidebar' }).getByRole('tab', { name: new RegExp(`^${tab}`) })
  if (await tabButton.getAttribute('aria-selected') !== 'true') await tabButton.click()
  return page.locator('#design-details')
}

/** Runs an entry of the Design editor's View options menu (bottom left), such as Fit canvas. */
export async function viewOption(page: Page, name: string | RegExp): Promise<void> {
  const button = page.getByRole('button', { name: 'View options', exact: true })
  await button.click()
  await page.getByRole('menuitem', { name }).click()
  // The menu returns focus to its button as it closes; wait, so later focus moves are not undone.
  await expect(button).toBeFocused()
}

/** Fits the Design canvas to its components. */
export async function fitCanvas(page: Page): Promise<void> {
  await viewOption(page, 'Fit canvas')
  await viewSettled(page)
}

/** Waits until a design that was just opened has been fitted into view, which takes a moment on a busy machine. */
export async function viewFitted(page: Page): Promise<void> {
  await expect.poll(() => page.locator('.vue-flow__viewport').evaluate(view => new DOMMatrix((view as HTMLElement).style.transform).a), { timeout: 20_000 }).not.toBe(1)
  await viewSettled(page)
}

/** Waits until the view stops gliding, after a fit or after something was brought into view. */
export async function viewSettled(page: Page): Promise<void> {
  const view = page.locator('.vue-flow__viewport')
  await expect.poll(async () => {
    const before = await view.getAttribute('style')
    await page.waitForTimeout(60)
    return before === await view.getAttribute('style')
  }).toBe(true)
}

/**
 * Waits until no toast is mid-transition. axe blends colors through ancestor opacity, so a toast
 * sampled during sonner's enter transition reports contrast it does not have once settled.
 */
export async function settleToasts(page: Page): Promise<void> {
  await expect.poll(() => page.locator('[data-sonner-toaster]').evaluate(async (toaster) => {
    const running = toaster.getAnimations({ subtree: true })
    await Promise.all(running.map(animation => animation.finished.catch(() => {})))
    return running.length
  })).toBe(0)
}

/** Imports a document through the Projects page and waits for its Design page to open. */
export async function importDocument(page: Page, doc: { name: string }): Promise<void> {
  await page.goto('/app')
  await page.locator('input[type="file"]').setInputFiles({ name: 'design.cascade.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) })
  await expect(page).toHaveURL(/\/app\/p\/[^/]+\/design$/)
  await expect(page.getByRole('heading', { level: 1, name: doc.name })).toBeVisible()
}

/** Example designs the gallery does not offer, by name. */
const EXAMPLES: Record<string, string> = { 'Digital Wallet': 'wallet', 'Flash Sale': 'flash-sale', 'Notification Hub': 'notifications' }

/** Opens a whole design in a project of its own: a copy from the gallery, or an example from its file. */
export async function openDesign(page: Page, name: string): Promise<void> {
  const file = EXAMPLES[name]
  if (file) {
    await importDocument(page, JSON.parse(readFileSync(require.resolve(`@cascade/model/examples/${file}.cascade.json`), 'utf8')) as { name: string })
    return
  }
  await page.goto('/templates')
  await page.getByRole('article', { name }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page).toHaveURL(/\/app\/p\/[^/]+\/design$/)
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}

/** Shows the Design page's Canvas or Outline, through the View options menu. */
export async function showView(page: Page, view: 'Canvas' | 'Outline'): Promise<void> {
  const button = page.getByRole('button', { name: 'View options', exact: true })
  await button.click()
  const item = page.getByRole('menuitem', { name: view === 'Outline' ? 'Show outline' : 'Show canvas' })
  if (await item.count()) await item.click()
  else await page.keyboard.press('Escape')
  await expect(button).toBeFocused()
}

/** Opens an entry of the Design page's project menu, such as Pipeline, Settings or Export project. */
export async function fromMore(page: Page, name: string): Promise<void> {
  await page.getByTestId('project-menu').click()
  await page.getByRole('menuitem', { name, exact: true }).first().click()
}

/** The menu with the pages, which a project with more than one has beside its name. */
export const pageMenu = (page: Page): Locator => page.getByTestId('page-menu')

/** Shows a page of the project by its name. */
export async function openPage(page: Page, name: string): Promise<void> {
  await pageMenu(page).click()
  await page.getByRole('menuitemradio', { name, exact: true }).click()
  await expect(pageMenu(page)).toHaveAccessibleName(`Page: ${name}. Change page`)
  await expect(page.getByRole('menu')).toHaveCount(0)
}

/** Runs an entry of the page menu, such as Rename page… or Move up. */
export async function pageAction(page: Page, name: string): Promise<void> {
  await pageMenu(page).click()
  await page.getByRole('menuitem', { name, exact: true }).click()
  await expect(page.getByRole('menu')).toHaveCount(0)
}

/** Leaves the Design page for the local projects list through the project menu. */
export async function backToProjects(page: Page): Promise<void> {
  await page.getByTestId('project-menu').click()
  await page.getByRole('menuitem', { name: 'Local projects' }).click()
}

/** The toolbar's Add button, which opens the list of components, cloud services and pipeline stages. */
export const addButton = (page: Page): Locator => tools(page).getByRole('button', { name: 'Add a component, service or stage', exact: true })

/** Waits until nothing in `part` says that the catalog is on its way, because what it adds can move or join the rest. */
export async function catalogLoaded(part: Page | Locator): Promise<void> {
  await expect(part.getByText('Loading the technology catalog.')).toHaveCount(0, { timeout: 60_000 })
}

/**
 * Puts a part on the canvas from the Add list: `text` finds it and `name` is its entry, the first one
 * unless given. It goes to the centre of the view, or to the point of the window that is given.
 */
export async function place(page: Page, text: string, { name, at }: { name?: string | RegExp, at?: { x: number, y: number } } = {}): Promise<void> {
  await addButton(page).click()
  await page.getByRole('combobox', { name: 'Search everything you can add' }).fill(text)
  await catalogLoaded(page.getByTestId('add-list'))
  await page.getByRole('option', name === undefined ? {} : { name }).first().click()
  await expect(page.getByTestId('canvas-hint')).toContainText(/^\s*(Click|Tap) where the/)
  // The list gives the focus back to its button when it has faded out, so later focus changes wait for that.
  await expect(page.getByTestId('add-list')).toHaveCount(0)
  if (at) await page.mouse.click(at.x, at.y)
  else await page.keyboard.press('Enter')
  await expect(page.getByTestId('canvas-hint').filter({ hasText: /where the .* goes/ })).toHaveCount(0)
}

/** Opens a new canvas with the given parts, placed one after another around its centre and fitted into view. */
export async function startDesign(page: Page, parts: readonly string[], width = 1440): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/app/sketch')
  await expect(page.getByTestId('canvas-empty')).toBeVisible()
  for (const part of parts) await place(page, part)
  await expect(page.locator('.vue-flow__node-arch')).toHaveCount(parts.length)
  await fitCanvas(page)
}

/** Chooses a drawing tool on the toolbar by its label, such as Box or Arrow. */
export async function chooseTool(page: Page, name: string): Promise<void> {
  const button = tools(page).getByRole('button', { name, exact: true })
  if (await button.count()) return button.click()
  // The tools used less have no button of their own.
  await tools(page).getByRole('button', { name: /^(More tools|Draw)/ }).click()
  await page.getByRole('menuitem', { name: new RegExp(`^${name}`) }).click()
}

/** Drags on the canvas between two points of the window, in a few steps, as a hand would. */
export async function drag(page: Page, from: { x: number, y: number }, to: { x: number, y: number }): Promise<void> {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 6 })
  await page.mouse.up()
}

/**
 * Waits until a page has finished downloading, for a test that opens another address next. Leaving
 * earlier cancels the page's downloads; Nuxt then reloads the page to recover the "missing" file, and
 * in WebKit that reload can cancel the new navigation.
 */
export async function settled(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle')
}

/** A card on the canvas: a component, a cloud service or a pipeline stage. */
export const card = (page: Page, name: string): Locator => page.locator('.vue-flow__node-arch').filter({ has: page.getByText(name, { exact: true }) }).first()

/**
 * Hovers a canvas card whose position the test measures next. While the canvas still fits its cards,
 * Playwright's hover can scroll the canvas element. The canvas undoes that when the scroll event
 * arrives, up to a frame later, and a position measured in between is wrong.
 */
export async function hoverCard(card: Locator): Promise<void> {
  await card.hover()
  await expect.poll(() => card.evaluate((element) => {
    const canvas = element.closest('.vue-flow')!
    return [canvas.scrollLeft, canvas.scrollTop]
  })).toEqual([0, 0])
}

/**
 * Checks that the canvas undoes a scroll of its element and shows the whole focused card. Four zoom
 * steps leave an edge of the card in view: whether focus alone then scrolls differs by browser, so the
 * test scrolls. Eight put the card fully outside, where the focus itself makes the browser scroll.
 */
export async function expectFocusKeepsCanvasInPlace(page: Page, from: Locator, to: Locator, zoomSteps: 4 | 8): Promise<void> {
  const level = page.getByRole('button', { name: /^Zoom \d+%/ })
  for (let step = 0; step < zoomSteps; step++) {
    const before = await level.textContent()
    await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
    await expect(level).not.toHaveText(before!)
  }
  // The label shows the level at once, while the canvas still animates towards it.
  const viewport = page.locator('.vue-flow__viewport')
  await expect.poll(() => viewport.evaluate(pane => `${Math.round(new DOMMatrix(getComputedStyle(pane).transform).a * 1000) / 10}%`)).toBe((await level.textContent())!.trim())
  await from.evaluate((element: HTMLElement) => element.focus({ preventScroll: true }))
  await to.evaluate((element: HTMLElement, scrolls: boolean) => {
    element.focus({ preventScroll: !scrolls })
    if (!scrolls) element.closest('.vue-flow')!.scrollLeft = 100
  }, zoomSteps === 8)
  await expect(to).toBeFocused()
  await expect.poll(() => to.evaluate((element) => {
    const canvas = element.closest('.vue-flow')!
    const card = element.getBoundingClientRect()
    const pane = canvas.getBoundingClientRect()
    return {
      scroll: [canvas.scrollLeft, canvas.scrollTop],
      visible: card.left >= pane.left && card.right <= pane.right && card.top >= pane.top && card.bottom <= pane.bottom,
    }
  })).toEqual({ scroll: [0, 0], visible: true })
}

/** Opens the project's Cloud, Pipeline or Environments section in Details, which show the project while nothing is selected. */
export async function openProjectSection(page: Page, title: string, { loaded = true } = {}): Promise<Locator> {
  if (await page.locator('.vue-flow__node.selected, .vue-flow__edge.selected').count()) await deselect(page)
  const details = await openSidebar(page, 'Details')
  await details.getByRole('tab', { name: 'More details' }).click()
  // What the catalog adds to the sections is there before anything in them is used, unless a test holds it back.
  if (loaded) await catalogLoaded(details)
  await unfold(page, title)
  return details
}

/** Chooses the main cloud in the project's details, with nothing selected. */
export async function chooseCloud(page: Page, cloud: string): Promise<Locator> {
  const details = await openProjectSection(page, 'Cloud')
  const select = details.getByRole('combobox', { name: 'Main cloud' })
  await select.click()
  await page.getByRole('option', { name: cloud, exact: true }).click()
  await expect(select).toHaveText(cloud)
  return details
}

/** Puts the project's services, or its pipeline stages, that the page does not show on it. */
export async function showParts(page: Page, kind: 'service' | 'stage', options: { loaded?: boolean } = {}): Promise<void> {
  const details = await openProjectSection(page, kind === 'service' ? 'Cloud' : 'Pipeline', options)
  await details.getByTestId(`hidden-${kind}s`).getByRole('button').click()
  await expect(details.getByTestId(`hidden-${kind}s`)).toHaveCount(0)
}

/** The card of a cloud service; it can have the name of the component it runs. */
export const serviceCard = (page: Page, name: string): Locator => page.locator('.vue-flow__node-arch[data-id^="service:"]').filter({ has: page.getByText(name, { exact: true }) }).first()

/** The card of a pipeline stage. */
export const stageCard = (page: Page, name: string): Locator => page.locator('.vue-flow__node-arch[data-id^="stage:"]').filter({ has: page.getByText(name, { exact: true }) }).first()

/** Waits until the open plan dialog has worked out the plan. */
export async function planReady(page: Page): Promise<void> {
  await expect(page.getByRole('dialog', { name: 'Generate plan' }).getByTestId('plan-file-name')).toBeVisible({ timeout: 60_000 })
}

/** Selects nothing. Escape closes an open sidebar first, and then ends the selection. */
export async function deselect(page: Page): Promise<void> {
  const sidebar = page.locator('#design-details')
  if (await sidebar.isVisible()) {
    // A menu that is still closing takes the first press.
    await expect(async () => {
      await page.keyboard.press('Escape')
      await expect(sidebar).toBeHidden({ timeout: 1000 })
    }).toPass()
  }
  await page.keyboard.press('Escape')
  await expect(page.locator('.vue-flow__node.selected')).toHaveCount(0)
}

/** Opens a section of the sidebar that starts folded; one that is open stays open. */
export async function unfold(page: Page, title: string): Promise<void> {
  const section = page.locator('#design-details details').filter({ has: page.getByRole('heading', { name: title, exact: true }) })
  if (await section.getAttribute('open') === null) await section.locator('summary').click()
}

/** Lists every technology choice of the component in the open panel, not only the first and those made. */
export async function everyTechnology(panel: Locator): Promise<void> {
  await expect(panel.locator('[data-capability]').first()).toBeVisible()
  const more = panel.getByTestId('more-technologies')
  if (await more.isVisible()) await more.click()
}
