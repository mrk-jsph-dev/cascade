import { expect, type Locator, type Page } from './test'

/** The Design editor's build rail: Add component, Connect, Select, Pan and the Sketch tools. */
export const tools = (page: Page): Locator => page.getByRole('toolbar', { name: 'Canvas tools' })

/**
 * Opens the Design editor's sidebar at `tab` (Details, Review or Quality). The tab names can carry
 * a count, such as "Review (3)", so they match by prefix.
 */
export async function openSidebar(page: Page, tab: 'Details' | 'Review' | 'Quality'): Promise<Locator> {
  const toggle = page.getByRole('button', { name: 'Sidebar', exact: true })
  if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click()
  const tabButton = page.getByRole('tab', { name: new RegExp(`^${tab}`) })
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

/** Leaves the Design page for the local projects list through the project menu. */
export async function backToProjects(page: Page): Promise<void> {
  await page.getByTestId('project-menu').click()
  await page.getByRole('menuitem', { name: 'Local projects' }).click()
}

/** The build rail's Add component button, which opens the component picker popover. */
export const choosePicker = (page: Page): Locator => tools(page).getByRole('button', { name: 'Add component', exact: true })

/** Opens the full component library: the picker, then its "All components" link. */
export async function openLibrary(page: Page): Promise<void> {
  await choosePicker(page).click()
  await page.getByRole('button', { name: 'All components, with descriptions' }).click()
}

/**
 * Waits until a page has finished downloading, for a test that opens another address next. Leaving
 * earlier cancels the page's downloads; Nuxt then reloads the page to recover the "missing" file, and
 * in WebKit that reload can cancel the new navigation.
 */
export async function settled(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle')
}

/** Opens the cloud design from the project menu: its page, or a new one. */
export async function openCloud(page: Page): Promise<void> {
  await page.getByTestId('project-menu').click()
  await page.getByTestId('menu-cloud').click()
  await expect(page.getByTestId('cloud-empty').or(page.locator('.vue-flow__node-arch')).first()).toBeVisible()
}

/** Opens the pipeline from the project menu: its page, or a new one with the design's stages. */
export async function openPipeline(page: Page): Promise<void> {
  await page.getByTestId('project-menu').click()
  await page.getByTestId('menu-pipeline').click()
  await expect(page.getByTestId('pipeline-empty').or(page.locator('.vue-flow__node-arch')).first()).toBeVisible()
  await expect(page.locator('.vue-flow[aria-label="Pipeline canvas"], [aria-label="Pipeline canvas"]').first()).toBeVisible()
}

/** A card on the canvas: a component's, or on a cloud page a service's, on a pipeline page a stage's. */
export const card = (page: Page, name: string): Locator => page.locator('.vue-flow__node-arch').filter({ has: page.getByText(name, { exact: true }) }).first()

/** Chooses the main cloud in the cloud page's Details, with nothing selected. */
export async function chooseCloud(page: Page, cloud: string): Promise<Locator> {
  const details = await openSidebar(page, 'Details')
  const select = details.getByRole('combobox', { name: 'Main cloud' })
  await select.click()
  await page.getByRole('option', { name: cloud, exact: true }).click()
  await expect(select).toHaveText(cloud)
  return details
}

/** In the open plan dialog, plans every design of the project; a project with one design has no such choice. */
export async function planWholeProject(page: Page): Promise<void> {
  const dialog = page.getByRole('dialog', { name: /^Generate \w+ plan$/ })
  await expect(dialog.getByTestId('plan-file-name')).toBeVisible({ timeout: 60_000 })
  const whole = dialog.getByRole('radio', { name: 'Whole project' })
  if (await whole.count() > 0) await whole.check()
  await expect(dialog.getByTestId('plan-file-name')).toBeVisible({ timeout: 60_000 })
}

/** Opens a section of the sidebar that starts folded; one that is open stays open. */
export async function unfold(page: Page, title: string): Promise<void> {
  const section = page.locator('#design-details details').filter({ has: page.getByRole('heading', { name: title, exact: true }) })
  if (await section.getAttribute('open') === null) await section.locator('summary').click()
}
