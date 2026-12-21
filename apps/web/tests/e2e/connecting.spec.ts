import { expect, test, type Locator, type Page } from '@playwright/test'
import { fitCanvas, settleToasts, showView, tools } from './helpers'

type Side = 'top' | 'right' | 'bottom' | 'left'

/** Opens a blank design with the given components (default names), shown on the canvas. */
async function design(page: Page, kinds: string[], width = 1440): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/app/sketch')
  await showView(page, 'Outline')
  await tools(page).getByRole('button', { name: 'More components', exact: true }).click()
  const palette = page.getByRole('complementary', { name: 'Components' })
  // Below 1280 px the library is a drawer that stays open for repeated adds until Done.
  for (const kind of kinds) await palette.getByRole('button', { name: new RegExp(`^Add ${kind} `) }).click()
  await palette.getByRole('button', { name: width >= 1280 ? 'Close panel' : 'Done', exact: true }).click()
  await expect(palette).toBeHidden()
  await showView(page, 'Canvas')
  await fitCanvas(page)
  await expect(page.locator('.vue-flow__node-arch')).toHaveCount(kinds.length)
}

/** A component card by its name (the subtitle can repeat a kind name, so only the name line counts). */
const card = (page: Page, name: string): Locator =>
  page.locator('.vue-flow__node-arch').filter({ has: page.locator('.arch-node span.font-semibold').getByText(name, { exact: true }) })
const edges = (page: Page): Locator => page.locator('.vue-flow__edge')
const live = (page: Page): Locator => page.locator('p.sr-only[role="status"][aria-live="polite"]')

/** A point 6 px outside the card edge, inside that side's handle target. */
async function handlePoint(page: Page, name: string, side: Side): Promise<{ x: number, y: number }> {
  const box = (await card(page, name).locator('.arch-node').boundingBox())!
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  if (side === 'top') return { x: middle.x, y: box.y - 6 }
  if (side === 'bottom') return { x: middle.x, y: box.y + box.height + 6 }
  if (side === 'left') return { x: box.x - 6, y: middle.y }
  return { x: box.x + box.width + 6, y: middle.y }
}

async function centre(locator: Locator): Promise<{ x: number, y: number }> {
  const box = (await locator.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** Drags from `from` to `to` with the mouse; `during` runs while the button is still down. */
async function drag(page: Page, from: { x: number, y: number }, to: { x: number, y: number }, during?: () => Promise<void>): Promise<void> {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + (to.x - from.x) / 2, from.y + (to.y - from.y) / 2, { steps: 6 })
  await during?.()
  await page.mouse.move(to.x, to.y, { steps: 6 })
  await page.mouse.up()
}

async function expectMessage(page: Page, text: string): Promise<void> {
  await expect(page.locator('[data-sonner-toast]').filter({ hasText: text })).toBeVisible()
  await expect(live(page)).toHaveText(text)
  await settleToasts(page)
}

test('a reversed drag connects in the allowed direction and says so; repeating it is refused by name', async ({ page }) => {
  await design(page, ['Service', 'Database'])
  await drag(page, await handlePoint(page, 'Database', 'bottom'), await centre(card(page, 'Service')))
  await expect(edges(page)).toHaveCount(1)
  await expect(edges(page)).toHaveAttribute('aria-label', 'SQL connection from Service to Database')
  await expectMessage(page, 'Connected Service → Database (SQL), in the allowed direction.')

  await drag(page, await handlePoint(page, 'Database', 'top'), await centre(card(page, 'Service')))
  await expectMessage(page, 'Already connected: Service → Database (SQL).')
  await expect(edges(page)).toHaveCount(1)

  // Dropping exactly on a handle of the target resolves the same way as a drop on the card.
  await drag(page, await handlePoint(page, 'Service', 'right'), await handlePoint(page, 'Database', 'left'))
  await expectMessage(page, 'Already connected: Service → Database (SQL).')
  await expect(edges(page)).toHaveCount(1)
})

test('an incompatible pair becomes one undoable draft, and repeating the drop selects it', async ({ page }) => {
  await design(page, ['Database', 'Cache'])
  await drag(page, await handlePoint(page, 'Database', 'bottom'), await centre(card(page, 'Cache')))
  await expect(edges(page)).toHaveCount(1)
  await expect(edges(page)).toHaveAttribute('aria-label', /^Draft connection from Database to Cache/)
  await expectMessage(page, 'Connected as a draft: its meaning is not chosen yet, so the plan will be marked as a draft.')

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(edges(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(edges(page)).toHaveCount(1)

  await fitCanvas(page)
  await drag(page, await handlePoint(page, 'Cache', 'top'), await centre(card(page, 'Database')))
  await expectMessage(page, 'These two components already have a draft connection. It is selected.')
  await expect(edges(page)).toHaveCount(1)
  await expect(edges(page)).toHaveClass(/selected/)
})

test('while dragging, typed targets show a Connect cue and the others stay readable but dimmed', async ({ page }) => {
  await design(page, ['Database', 'Service', 'Cache'])
  await drag(page, await handlePoint(page, 'Database', 'bottom'), { x: 20, y: 450 }, async () => {
    await expect(card(page, 'Service').locator('.arch-node')).toHaveAttribute('data-connect', 'connect')
    await expect(card(page, 'Service')).toContainText('Connect')
    await expect(card(page, 'Cache').locator('.arch-node')).toHaveAttribute('data-connect', 'blocked')
    await expect(card(page, 'Cache').locator('span.font-semibold')).toHaveCSS('opacity', '1')
  })
  await expect(card(page, 'Service').locator('.arch-node')).not.toHaveAttribute('data-connect', /.+/)
  await expect(edges(page)).toHaveCount(0)
})

test('self, group and empty-canvas drops make no edit', async ({ page }) => {
  await design(page, ['Service', 'Service', 'Database'])
  const service = card(page, 'Service')
  await drag(page, await handlePoint(page, 'Service', 'bottom'), await centre(service))
  await drag(page, await handlePoint(page, 'Service', 'bottom'), { x: 30, y: 450 })
  await expect(edges(page)).toHaveCount(0)

  // Group Service 2 and Database, then drop on the group's frame outside both cards.
  await card(page, 'Service 2').click()
  await card(page, 'Database').click({ modifiers: ['Shift'] })
  await page.keyboard.press('ControlOrMeta+g')
  const group = page.locator('.vue-flow__node-archGroup')
  await expect(group).toHaveCount(1)
  const frame = (await group.boundingBox())!
  await drag(page, await handlePoint(page, 'Service', 'bottom'), { x: frame.x + 6, y: frame.y + 6 })
  await expect(edges(page)).toHaveCount(0)
})

test('Escape during a drag cancels it, keeps the selection, and the release makes no edit', async ({ page }) => {
  await design(page, ['Service', 'Database'])
  await card(page, 'Service').click()
  await expect(card(page, 'Service')).toHaveClass(/selected/)
  await drag(page, await handlePoint(page, 'Service', 'bottom'), await centre(card(page, 'Database')), async () => {
    await page.keyboard.press('Escape')
  })
  await expect(edges(page)).toHaveCount(0)
  await expect(card(page, 'Service')).toHaveClass(/selected/)
  await expect(live(page)).toHaveText('Connection cancelled.')
})

test('reconnecting to an incompatible endpoint keeps the refusal and never flips or drafts', async ({ page }) => {
  await design(page, ['Service', 'Database', 'Cache'])
  await drag(page, await handlePoint(page, 'Service', 'bottom'), await centre(card(page, 'Database')))
  const edge = edges(page)
  await expect(edge).toHaveAttribute('aria-label', 'SQL connection from Service to Database')
  const id = await edge.getAttribute('data-id')
  await settleToasts(page)

  await expect(edge).toHaveClass(/selected/)
  const from = (await edge.locator('.vue-flow__edgeupdater-target').boundingBox())!
  await drag(page, { x: from.x + from.width / 2, y: from.y + from.height / 2 }, await centre(card(page, 'Cache')))
  await expect(page.getByText('These endpoints use a different connection type.', { exact: true })).toBeVisible()
  await expect(edge).toHaveCount(1)
  await expect(edge).toHaveAttribute('data-id', id!)
  await expect(edge).toHaveAttribute('aria-label', 'SQL connection from Service to Database')
  // No connect cue outlives the reconnect drag.
  await expect(page.locator('[data-connect]')).toHaveCount(0)
})

test.describe('body drags', () => {
  test.describe.configure({ retries: 0 })

  test('starting 4, 12 and 24 px inside any edge never create a connection, at 100% and 50% zoom', async ({ page }) => {
    await design(page, ['Service', 'Service'])
    const zoom = page.getByRole('group', { name: 'Zoom' })
    for (const level of ['100%', '50%']) {
      // The readout resets to 100%; five 10% steps down give 50%.
      await zoom.getByRole('button', { name: /^Zoom \d+%\. Reset to 100%$/ }).click()
      await expect(zoom.getByRole('button', { name: 'Zoom 100%. Reset to 100%' })).toBeVisible()
      if (level === '50%') {
        for (const step of [90, 80, 70, 60, 50]) {
          await zoom.getByRole('button', { name: 'Zoom out' }).click()
          await expect(zoom.getByRole('button', { name: `Zoom ${step}%. Reset to 100%` })).toBeVisible()
        }
      }
      await expect(zoom.getByRole('button', { name: `Zoom ${level}. Reset to 100%` })).toBeVisible()
      for (const side of ['top', 'right', 'bottom', 'left'] as const) {
        for (const inset of [4, 12, 24]) {
          const service = card(page, 'Service')
          const target = card(page, 'Service 2')
          await expect(service).toBeInViewport()
          await expect(target).toBeInViewport()
          const box = (await service.locator('.arch-node').boundingBox())!
          const start = side === 'top'
            ? { x: box.x + box.width / 2, y: box.y + inset }
            : side === 'bottom'
              ? { x: box.x + box.width / 2, y: box.y + box.height - inset }
              : side === 'left'
                ? { x: box.x + inset, y: box.y + box.height / 2 }
                : { x: box.x + box.width - inset, y: box.y + box.height / 2 }
          const transform = () => service.evaluate(element => (element as HTMLElement).style.transform)
          const before = await transform()
          await drag(page, start, await centre(target))
          await expect(edges(page), `${level} ${side} ${inset}px`).toHaveCount(0)
          // The drag moved the card; undo puts it back for the next start point.
          if (await transform() !== before) {
            await page.getByRole('button', { name: 'Undo' }).click()
            await expect.poll(transform).toBe(before)
          }
        }
      }
    }
  })
})

test('keyboard: C opens the picker, Enter connects, and focus returns to the source; the draft path also works', async ({ page }) => {
  await design(page, ['Service', 'Database', 'Cache'])
  await card(page, 'Service').focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('c')
  const dialog = page.getByRole('dialog', { name: 'Connect Service to…' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Database', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeHidden()
  await expect(edges(page)).toHaveAttribute('aria-label', 'SQL connection from Service to Database')
  await expect(card(page, 'Service')).toBeFocused()

  await card(page, 'Database').focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('c')
  const fromDatabase = page.getByRole('dialog', { name: 'Connect Database to…' })
  await fromDatabase.getByRole('button', { name: 'Connect to Cache as a draft' }).focus()
  await page.keyboard.press('Enter')
  await expect(fromDatabase).toBeHidden()
  await expect(edges(page)).toHaveCount(2)
  await expect(card(page, 'Database')).toBeFocused()
})

test.describe('Connect mode', () => {
  test('tap a source then a target; a tap on empty canvas clears the source; Cancel and Escape leave', async ({ page }) => {
    await design(page, ['Service', 'Database', 'Cache'], 850)
    const tools = page.getByRole('toolbar', { name: 'Canvas tools' })
    const mode = tools.getByRole('button', { name: 'Connect mode' })
    const banner = page.getByTestId('connect-mode-banner')
    await mode.click()
    await expect(mode).toHaveAttribute('aria-pressed', 'true')
    // The component added last is still selected, so it is the source.
    await expect(banner).toContainText('tap the component to connect Cache to.')
    await page.mouse.click(20, 450)
    await expect(banner).toContainText('tap the component to connect from.')

    await card(page, 'Service').click()
    await expect(banner).toContainText('tap the component to connect Service to.')
    await page.mouse.click(20, 450)
    await expect(banner).toContainText('tap the component to connect from.')
    await expect(live(page)).toHaveText('Source cleared. Tap the component to connect from.')

    await card(page, 'Service').click()
    await card(page, 'Database').click()
    await expect(edges(page)).toHaveAttribute('aria-label', 'SQL connection from Service to Database')
    await expect(live(page)).toHaveText('Connected.')

    // The same pair again is refused with its reason, and the source stays chosen.
    await card(page, 'Database').click()
    await card(page, 'Service').click()
    await expectMessage(page, 'Already connected: Service → Database (SQL).')
    await expect(banner).toContainText('tap the component to connect Database to.')
    await expect(edges(page)).toHaveCount(1)

    await banner.getByRole('button', { name: 'Cancel' }).click()
    await expect(banner).toBeHidden()
    await expect(mode).toHaveAttribute('aria-pressed', 'false')

    await mode.click()
    await page.keyboard.press('Escape')
    await expect(banner).toBeHidden()
  })

  test('taps follow the same flip and draft rules as drags', async ({ page }) => {
    await design(page, ['Database', 'Service', 'Cache'])
    await page.keyboard.press('Escape')
    await page.getByRole('toolbar', { name: 'Canvas tools' }).getByRole('button', { name: 'Connect mode' }).click()
    await card(page, 'Database').click()
    await expect(card(page, 'Service').locator('.arch-node')).toHaveAttribute('data-connect', 'connect')
    await card(page, 'Service').click()
    await expect(edges(page)).toHaveAttribute('aria-label', 'SQL connection from Service to Database')
    await expectMessage(page, 'Connected Service → Database (SQL), in the allowed direction.')

    await card(page, 'Database').click()
    await card(page, 'Cache').click()
    await expect(page.locator('.vue-flow__edge[aria-label^="Draft connection from Database to Cache"]')).toHaveCount(1)
    await expectMessage(page, 'Connected as a draft: its meaning is not chosen yet, so the plan will be marked as a draft.')
    await expect(page.locator('[data-connect]')).toHaveCount(0)
  })

  test('a selected component becomes the source, and touch taps connect', async ({ browser, browserName }) => {
    test.skip(browserName !== 'chromium', 'Touch is emulated in Chromium; real-device touch is human evidence.')
    const context = await browser.newContext({ hasTouch: true, viewport: { width: 320, height: 800 } })
    const page = await context.newPage()
    await design(page, ['Service', 'Database'], 320)
    await card(page, 'Service').tap()
    await expect(card(page, 'Service')).toHaveClass(/selected/)
    await page.getByRole('toolbar', { name: 'Canvas tools' }).getByRole('button', { name: 'Connect mode' }).tap()
    await expect(page.getByTestId('connect-mode-banner')).toContainText('connect Service to.')
    await card(page, 'Database').tap()
    await expect(edges(page)).toHaveAttribute('aria-label', 'SQL connection from Service to Database')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    await context.close()
  })

  test('is unavailable in a tab where the project is open elsewhere, and drags there make no edit', async ({ page }) => {
    await design(page, ['Service', 'Database'])
    await expect(page).toHaveURL(/\/app\/p\/[^/]+\/design$/)
    await expect(page.getByRole('status').filter({ hasText: /^\s*Saved/ })).toBeVisible()
    const second = await page.context().newPage()
    await second.setViewportSize({ width: 1440, height: 900 })
    await second.goto(page.url())
    await expect(second.getByRole('status').filter({ hasText: 'open in another tab' })).toBeVisible()
    await fitCanvas(second)
    await expect(second.getByRole('toolbar', { name: 'Canvas tools' }).getByRole('button', { name: 'Connect mode' })).toBeDisabled()
    await drag(second, await handlePoint(second, 'Service', 'bottom'), await centre(card(second, 'Database')))
    await expect(edges(second)).toHaveCount(0)
  })
})
