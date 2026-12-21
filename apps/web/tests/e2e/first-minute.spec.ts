import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { openSidebar, showView, tools } from './helpers'

const library = (page: Page): Locator => page.getByRole('complementary', { name: 'Components' })
const search = (page: Page): Locator => library(page).getByRole('searchbox', { name: 'Search components' })
/** More components, at the end of the tool island: opens the component library. */
const more = (page: Page): Locator => tools(page).getByRole('button', { name: 'More components', exact: true })
const cards = (page: Page): Locator => page.locator('.vue-flow__node-arch')
const card = (page: Page, name: string): Locator =>
  cards(page).filter({ has: page.locator('.arch-node span.font-semibold').getByText(name, { exact: true }) })
const pick = (page: Page, kind: string): Promise<void> => library(page).getByRole('button', { name: new RegExp(`^Add ${kind} `) }).click()
const axe = (page: Page, selector: string) =>
  new AxeBuilder({ page }).include(selector).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()

async function blank(page: Page, width: number, height = 900): Promise<void> {
  await page.setViewportSize({ width, height })
  await page.goto('/app/sketch')
  await expect(page.getByRole('heading', { name: 'Untitled', exact: true })).toBeVisible()
}

/** Asserts the card lies fully inside the canvas pane. */
async function expectInPane(page: Page, target: Locator): Promise<void> {
  const pane = (await page.locator('.vue-flow').boundingBox())!
  const box = (await target.locator('.arch-node').boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(pane.x)
  expect(box.y).toBeGreaterThanOrEqual(pane.y)
  expect(box.x + box.width).toBeLessThanOrEqual(pane.x + pane.width + 0.5)
  expect(box.y + box.height).toBeLessThanOrEqual(pane.y + pane.height + 0.5)
}

/** Drags from one card's bottom or right handle (just outside its edge) onto another card. */
async function connectByDrag(page: Page, from: string, to: string, side: 'bottom' | 'right'): Promise<void> {
  const source = (await card(page, from).locator('.arch-node').boundingBox())!
  const target = (await card(page, to).locator('.arch-node').boundingBox())!
  await page.mouse.move(
    side === 'bottom' ? source.x + source.width / 2 : source.x + source.width + 6,
    side === 'bottom' ? source.y + source.height + 6 : source.y + source.height / 2,
  )
  await page.mouse.down()
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 8 })
  await page.mouse.up()
}

test.describe('empty canvas', () => {
  test('welcomes with how to start, and More components opens the library card with its search focused', async ({ page }) => {
    await blank(page, 1440)
    await expect(page.getByTestId('canvas-empty')).toContainText('Pick a component in the toolbar, or press 1 to 7, then click where it goes.')
    await more(page).click()
    await expect(library(page)).toBeVisible()
    await expect(search(page)).toBeFocused()
    expect((await axe(page, '#design-library')).violations.map(v => v.id)).toEqual([])

    await pick(page, 'Service')
    await expect(cards(page)).toHaveCount(1)
    await expect(page.getByTestId('canvas-empty')).toHaveCount(0)
    await search(page).focus()
    await page.keyboard.press('Escape')
    await expect(library(page)).toBeHidden()
    await expect(more(page)).toBeFocused()
  })

  test('docks the library as an inset card below the project menu at 1440 px', async ({ page }) => {
    await blank(page, 1440)
    await more(page).click()
    const panel = page.locator('#design-library')
    await expect(panel).toBeVisible()
    const box = (await panel.boundingBox())!
    expect(Math.round(box.width)).toBe(280)
    // Inset 16 px from the editor's left and bottom edges, and 82 px from the top, below the
    // project and page-action groups floating over the editor.
    const inset = await panel.evaluate((el) => {
      const own = el.getBoundingClientRect()
      const area = el.parentElement!.getBoundingClientRect()
      return { left: own.left - area.left, top: own.top - area.top, bottom: area.bottom - own.bottom }
    })
    expect(inset).toEqual({ left: 16, top: 82, bottom: 16 })
    expect(await panel.evaluate(el => Number.parseFloat(getComputedStyle(el).borderTopLeftRadius))).toBeGreaterThan(0)
    // Nothing in the library is a dialog at this width, and no Done action is offered.
    await expect(library(page).getByRole('button', { name: 'Done', exact: true })).toHaveCount(0)
  })

  test('has no welcome and no placing tools when editing is unavailable', async ({ page, context }) => {
    await blank(page, 1440)
    // Placing a component saves the project; a second tab of it is read-only.
    await more(page).click()
    await pick(page, 'Service')
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(page.getByTestId('canvas-empty')).toBeVisible()
    await expect(page).toHaveURL(/\/design$/)
    const second = await context.newPage()
    // The undo is saved shortly after; reload the second tab until it shows the empty design.
    await expect(async () => {
      await second.goto(page.url())
      await expect(second.getByTestId('canvas-empty')).toContainText('This architecture has no components yet.', { timeout: 1000 })
    }).toPass()
    await expect(second.getByRole('heading', { name: 'Start your architecture' })).toHaveCount(0)
    await expect(tools(second).getByRole('button', { name: 'Place Service', exact: true })).toBeDisabled()
  })
})

for (const width of [850, 320]) {
  test(`the library drawer stays open for repeated adds at ${width} px, and Escape returns focus to its opener`, async ({ page }) => {
    await blank(page, width, 800)
    await more(page).click()
    await expect(page.getByRole('dialog', { name: 'Components' })).toBeVisible()
    await expect(search(page)).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(library(page)).toBeHidden()
    await expect(more(page)).toBeFocused()

    await more(page).click()
    const added = library(page).getByTestId('library-added')
    await expect(added).toHaveText('Choose components to add.')
    for (const kind of ['Service', 'Service', 'Database']) {
      await pick(page, kind)
      await expect(added).toHaveText(`Added ${kind}.`)
      // Each new card is placed where it can be seen (behind the drawer, inside the canvas pane).
      await expectInPane(page, page.locator('.vue-flow__node-arch.selected'))
    }
    await expect(library(page)).toBeVisible()
    expect((await axe(page, '[role="dialog"]')).violations.map(v => v.id)).toEqual([])
    await page.keyboard.press('Escape')
    await expect(library(page)).toBeHidden()
    await expect(more(page)).toBeFocused()
    await expect(cards(page)).toHaveCount(3)
  })
}

test.describe('component search', () => {
  test('maps backend, API and client words to the nearest kinds, and states the client-app gap', async ({ page }) => {
    await blank(page, 1440)
    await more(page).click()
    const hint = library(page).getByTestId('component-search-hint')
    const shown = () => library(page).locator('[data-kind]').evaluateAll(items => items.map(item => item.getAttribute('data-kind')))

    await search(page).fill('backend')
    expect(await shown()).toEqual(['gateway', 'service'])
    await expect(hint).toHaveText('')

    await search(page).fill('web app')
    expect(await shown()).toEqual(['service'])
    await expect(hint).toContainText('There is no web-app or client component yet.')
    await expect(hint).toBeVisible()
    await expect(search(page)).toHaveAttribute('aria-describedby', 'component-search-hint')

    for (const term of ['frontend', 'client']) {
      await search(page).fill(term)
      expect(await shown()).toEqual(['service'])
      await expect(hint).toContainText('A Service is the closest fit')
    }
  })

  test('explains a search with no match and clears it', async ({ page }) => {
    await blank(page, 1440)
    await more(page).click()
    await search(page).fill('kubernetes')
    await expect(library(page)).toContainText('No matching components')
    await expect(library(page)).toContainText('Nothing matches “kubernetes”.')
    await library(page).getByRole('button', { name: 'Clear search' }).click()
    await expect(search(page)).toHaveValue('')
    await expect(search(page)).toBeFocused()
    await expect(library(page).locator('[data-kind]')).toHaveCount(8)
  })
})

test.describe('/ shortcut', () => {
  const popover = (page: Page): Locator => page.getByTestId('component-search')
  const popoverInput = (page: Page): Locator => page.getByRole('combobox', { name: 'Component to place' })

  for (const width of [1440, 850]) {
    test(`opens the component search on the canvas at ${width} px, without typing the slash`, async ({ page }) => {
      await blank(page, width)
      await page.locator('#main').focus()
      await page.keyboard.press('/')
      await expect(popover(page)).toBeVisible()
      await expect(popoverInput(page)).toBeFocused()
      await expect(popoverInput(page)).toHaveValue('')
      // Inside the search field, the slash is text.
      await page.keyboard.press('/')
      await expect(popoverInput(page)).toHaveValue('/')
      await page.keyboard.press('Escape')
      await expect(popover(page)).toHaveCount(0)
      await expect(page.locator('#main')).toBeFocused()
      await expect(cards(page)).toHaveCount(0)
    })
  }

  test('in Outline view opens the library, and moves focus back to its search when already open', async ({ page }) => {
    await blank(page, 850)
    await showView(page, 'Outline')
    await page.locator('#main').focus()
    await page.keyboard.press('/')
    await expect(search(page)).toBeFocused()
    await library(page).getByRole('button', { name: /^Add Service / }).focus()
    await page.keyboard.press('/')
    await expect(search(page)).toBeFocused()
    await expect(search(page)).toHaveValue('')
  })

  test('types into text fields and is listed in the shortcut sheet', async ({ page }) => {
    await blank(page, 1440)
    await more(page).click()
    await pick(page, 'Service')
    await library(page).getByRole('button', { name: 'Close panel' }).click()
    const name = (await openSidebar(page, 'Details')).getByRole('textbox', { name: 'Name', exact: true })
    await name.fill('Orders')
    await name.press('/')
    await expect(name).toHaveValue('Orders/')
    await expect(popover(page)).toHaveCount(0)

    await page.locator('#main').focus()
    await page.keyboard.press('?')
    const sheet = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
    await expect(sheet).toContainText('Search components to place')
  })
})

test('new components stay fully in view when the canvas is zoomed in and crowded', async ({ page }) => {
  await blank(page, 1440)
  for (let step = 0; step < 4; step++) await page.getByRole('button', { name: 'Zoom in' }).click()
  await more(page).click()
  for (let index = 0; index < 6; index++) {
    await pick(page, 'Service')
    await expect(cards(page)).toHaveCount(index + 1)
    await expectInPane(page, page.locator('.vue-flow__node-arch.selected'))
  }
})

test.describe('first connection', () => {
  for (const width of [1440, 850]) {
    test(`two Services and a Database are placed and connected in 7 actions at ${width} px`, async ({ page }) => {
      await blank(page, width)
      await more(page).click() // 1
      for (const kind of ['Service', 'Service', 'Database']) await pick(page, kind) // 2–4
      await library(page).getByRole('button', { name: width >= 1280 ? 'Close panel' : 'Done', exact: true }).click() // 5
      await expect(library(page)).toBeHidden()
      // Service 2 sits up and left of Service, and Database directly above Service (centre-out placement).
      await connectByDrag(page, 'Service', 'Service 2', 'bottom') // 6
      // Database sits right of Service 2; the placement gap keeps their facing handle targets apart.
      await connectByDrag(page, 'Service 2', 'Database', 'right') // 7
      await expect(page.locator('.vue-flow__edge')).toHaveCount(2)
      await expect(page.locator('.vue-flow__edge[aria-label^="HTTP connection from Service to Service 2"]')).toHaveCount(1)
      await expect(page.locator('.vue-flow__edge[aria-label^="SQL connection from Service 2 to Database"]')).toHaveCount(1)
      await expect(page.getByRole('dialog')).toHaveCount(0)
    })
  }

  test('two Services and a Database are placed and connected in 9 actions at 320 px with Connect mode', async ({ page }) => {
    await blank(page, 320, 800)
    await more(page).click() // 1
    // Picked so the last one added, which stays selected, becomes Connect mode's source.
    for (const kind of ['Database', 'Service', 'Service']) await pick(page, kind) // 2–4
    await library(page).getByRole('button', { name: 'Done', exact: true }).click() // 5
    await expect(library(page)).toBeHidden()
    await tools(page).getByRole('button', { name: 'Connect mode' }).click() // 6
    await card(page, 'Service').click() // 7: Service 2 → Service
    await card(page, 'Service').click() // 8: new source
    await card(page, 'Database').click() // 9
    await expect(page.locator('.vue-flow__edge')).toHaveCount(2)
    await expect(page.locator('.vue-flow__edge[aria-label^="HTTP connection from Service 2 to Service"]')).toHaveCount(1)
    await expect(page.locator('.vue-flow__edge[aria-label^="SQL connection from Service to Database"]')).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })
})
