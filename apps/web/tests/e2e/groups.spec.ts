import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { inflateRawSync } from 'node:zlib'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from './test'

import { card, deselect, drag, fromMore, importDocument, planReady, openSidebar, openDesign, viewFitted } from './helpers'

// A group, or everything on a page, can be shown as one card and opened again. That changes how the
// page looks and nothing else: the design and its plan stay as they are.
const SHOP = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../../packages/model/examples/ecommerce.cascade.json'), 'utf8'))

const closed = (page: Page, name?: string): Locator => {
  const cards = page.locator('.vue-flow__node-closedGroup')
  return name ? cards.filter({ has: page.getByText(name, { exact: true }) }) : cards
}
const frame = (page: Page, name: string): Locator => page.locator('.vue-flow__node-archGroup').filter({ has: page.getByText(name, { exact: true }) })
const cards = (page: Page): Locator => page.locator('.vue-flow__node-arch')
const arrows = (page: Page): Locator => page.locator('.vue-flow__node-annotation')
/** Waits until the cards have landed and the view has stopped. */
const landed = async (page: Page): Promise<void> => {
  const view = () => page.locator('.vue-flow__viewport').getAttribute('style')
  await expect.poll(async () => {
    const before = await view()
    await page.waitForTimeout(120)
    return before === await view() && await page.locator('.vue-flow__node, .vue-flow__edge').evaluateAll(all => all.every(e => e.getAnimations().length === 0 && !(e as HTMLElement).style.translate))
  }).toBe(true)
}
const middle = async (item: Locator) => {
  const { x, y, width, height } = (await item.boundingBox())!
  return { x: x + width / 2, y: y + height / 2, width, height }
}

async function open(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, SHOP)
  await expect(cards(page)).toHaveCount(12)
  await viewFitted(page)
  await landed(page)
}

async function exported(page: Page) {
  const download = page.waitForEvent('download')
  await fromMore(page, 'Export project')
  const path = await (await download).path()
  // A menu that is still closing takes the next key.
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(page.getByTestId('project-menu')).toBeFocused()
  return JSON.parse(readFileSync(path, 'utf8'))
}

/** One file of a ZIP, by the end of its name. */
async function unzipped(path: string, name: string): Promise<string> {
  const bytes = readFileSync(path)
  for (let at = bytes.indexOf('PK\x01\x02', 0, 'latin1'); at >= 0; at = bytes.indexOf('PK\x01\x02', at + 46, 'latin1')) {
    const [method, size, length, local] = [bytes.readUInt16LE(at + 10), bytes.readUInt32LE(at + 20), bytes.readUInt16LE(at + 28), bytes.readUInt32LE(at + 42)]
    if (!bytes.toString('utf8', at + 46, at + 46 + length).endsWith(name)) continue
    const start = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28)
    const data = bytes.subarray(start, start + size)
    return (method === 8 ? inflateRawSync(data) : data).toString('utf8')
  }
  throw new Error(`${name} is not in the ZIP.`)
}

test('a group closes into one card, keeps its lines, and opens again where everything was', async ({ page }) => {
  await open(page)
  const before = await exported(page)
  await page.getByRole('button', { name: 'Show Payments as one card' }).click()
  await expect(closed(page, 'Payments')).toContainText('3 parts')
  await expect(cards(page)).toHaveCount(9)
  await expect(frame(page, 'Payments')).toHaveCount(0)
  await landed(page)
  // The two connections from outside end at the card; the two inside are not shown.
  await expect(page.locator('.vue-flow__edge')).toHaveCount(10)
  expect((await exported(page)).nodes).toEqual(before.nodes)

  await closed(page, 'Payments').dblclick()
  await expect(cards(page)).toHaveCount(12)
  await landed(page)
  // The view moved in to what opened, and nothing lies over it.
  const box = (await frame(page, 'Payments').boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(1440)
  await expect(page.getByTestId('selection-panel')).toHaveCount(0)
  const after = await exported(page)
  expect({ ...after, updatedAt: '' }).toMatchObject({ ...before, updatedAt: '', pages: [{ ...before.pages[0], layout: { ...before.pages[0].layout, viewport: expect.anything() } }] })

  // The same key goes back out.
  await page.keyboard.press('Shift+G')
  await expect(closed(page, 'Payments')).toBeVisible()
  await expect(cards(page)).toHaveCount(9)
})

test('the whole design closes into one card, its groups included, and undo opens it', async ({ page }) => {
  await open(page)
  await page.keyboard.press('Shift+G')
  await expect(closed(page, 'E-commerce Platform')).toContainText('12 parts')
  await expect(cards(page)).toHaveCount(0)
  await expect(page.locator('.vue-flow__edge')).toHaveCount(0)
  await landed(page)
  await page.keyboard.press('Shift+G')
  await expect(cards(page)).toHaveCount(12)
  await expect(frame(page, 'Payments')).toBeVisible()
  await landed(page)

  await page.getByRole('button', { name: 'View options', exact: true }).click()
  await page.getByRole('menuitem', { name: /^Show all as one card/ }).click()
  await expect(closed(page)).toHaveCount(1)
  await page.keyboard.press('ControlOrMeta+z')
  await expect(cards(page)).toHaveCount(12)
  await landed(page)
  // Nothing of the motion stays behind.
  await expect(page.locator('.studio-canvas [data-closed-group]')).toHaveCount(0)
})

test('two closed groups are joined with an arrow, which holds on when they move and open', async ({ page }) => {
  await open(page)
  await card(page, 'Inventory Service').click()
  await card(page, 'Inventory DB').click({ modifiers: ['Shift'] })
  await page.getByTestId('fold').click()
  // A group made this way asks for its name.
  await expect(page.getByRole('textbox', { name: 'Group name' })).toBeFocused()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Inventory')
  await page.keyboard.press('Enter')
  await expect(closed(page, 'Inventory')).toContainText('2 parts')
  await expect(closed(page, 'Inventory')).toBeFocused()
  await deselect(page)
  await page.getByRole('button', { name: 'Show Payments as one card' }).click()
  await landed(page)
  await deselect(page)

  const from = await middle(closed(page, 'Payments'))
  await page.keyboard.press('a')
  await drag(page, from, await middle(closed(page, 'Inventory')))
  await expect(arrows(page)).toHaveCount(1)
  const joined = await exported(page)
  const [payments, inventory] = ['Payments', 'Inventory'].map(name => joined.groups.find((g: { name: string }) => g.name === name).id)
  expect(joined.pages[0].annotations).toMatchObject([{ shape: 'arrow', start: { kind: 'group', id: payments }, end: { kind: 'group', id: inventory } }])

  // The arrow goes with a card that is dragged, and to the frame when it opens.
  const at = await middle(closed(page, 'Inventory'))
  await deselect(page)
  await drag(page, { x: at.x - 20, y: at.y }, { x: at.x - 220, y: at.y + 60 })
  await landed(page)
  const moved = await exported(page)
  expect(moved.pages[0].annotations[0].end).toEqual({ kind: 'group', id: inventory })
  expect(moved.pages[0].annotations[0].points).not.toEqual(joined.pages[0].annotations[0].points)
  const place = (doc: typeof moved, id: string) => doc.pages[0].layout.nodes.find((n: { nodeId: string }) => n.nodeId === id)
  expect(place(moved, 'n-inventory').x).toBeLessThan(place(joined, 'n-inventory').x)
  expect(place(moved, 'n-inventory-db').x - place(moved, 'n-inventory').x).toBe(place(joined, 'n-inventory-db').x - place(joined, 'n-inventory').x)

  await closed(page, 'Inventory').getByRole('button', { name: 'Open Inventory' }).click()
  await landed(page)
  const opened = await exported(page)
  const bounds = opened.pages[0].layout.groups.find((g: { groupId: string }) => g.groupId === inventory)
  const tip = opened.pages[0].annotations[0].points.at(-1)
  expect(tip.x === bounds.x || tip.x === bounds.x + bounds.width || tip.y === bounds.y || tip.y === bounds.y + bounds.height).toBe(true)
})

test('a whole design is copied as one card into another project and joined to what is there', async ({ page, browserName }) => {
  await open(page)
  await page.keyboard.press('Shift+G')
  await landed(page)
  const copied = page.evaluate(() => new Promise<[string, string][]>(resolve => globalThis.addEventListener('copy', ({ clipboardData }) =>
    resolve([...clipboardData!.types].map(type => [type, clipboardData!.getData(type)])), { once: true })))
  await page.keyboard.press('ControlOrMeta+c')
  await expect(page.getByRole('status').filter({ hasText: /^Copied/ }).first()).toBeAttached()

  const other = await page.context().newPage()
  await other.setViewportSize({ width: 1440, height: 900 })
  await other.goto('/app/sketch')
  await expect(other.getByTestId('canvas-empty')).toBeVisible()
  await other.keyboard.press('b')
  await drag(other, { x: 300, y: 250 }, { x: 480, y: 340 })
  await other.keyboard.type('Partner')
  await other.keyboard.press('Escape')
  await deselect(other)
  await other.locator('#main').focus()
  // A copy lands where the pointer is.
  await other.mouse.move(900, 500)
  // Without a window Firefox keeps only text and HTML on the clipboard, so there the copy is handed over as a paste.
  if (browserName === 'firefox') {
    await other.evaluate((data) => {
      const clipboardData = new DataTransfer()
      for (const [type, text] of data) clipboardData.setData(type, text)
      const paste = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
      // Firefox leaves out data that is given to the constructor.
      Object.defineProperty(paste, 'clipboardData', { value: clipboardData })
      document.querySelector('#main')!.dispatchEvent(paste)
    }, await copied)
  }
  else await other.keyboard.press('ControlOrMeta+v')
  await expect(closed(other, 'E-commerce Platform')).toContainText('12 parts')
  const pasted = await exported(other)
  expect(pasted.nodes).toHaveLength(12)
  expect(pasted.groups).toMatchObject([{ name: 'E-commerce Platform' }])
  expect(pasted.edges).toHaveLength(SHOP.edges.length)

  await deselect(other)
  await other.keyboard.press('a')
  await drag(other, { x: 390, y: 295 }, await middle(closed(other, 'E-commerce Platform')))
  expect((await exported(other)).pages[0].annotations.at(-1)).toMatchObject({ start: { kind: 'shape' }, end: { kind: 'group', id: pasted.groups[0].id } })
})

test('the plan covers what is inside a closed group, and lists the group with its arrows', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Show Payments as one card' }).click()
  await landed(page)
  await deselect(page)
  await page.keyboard.press('a')
  await drag(page, await middle(closed(page, 'Payments')), await middle(card(page, 'Inventory Service')))
  await page.getByTestId('generate-plan').click()
  await planReady(page)
  const dialog = page.getByRole('dialog', { name: 'Generate plan' })
  const download = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'Generate ZIP' }).click()
  const text = await unzipped(await (await download).path(), 'technical-design.md')
  expect(text).toMatch(/\| Payments \| Payment Service, Payments DB, Payment Provider \| to Inventory Service \|/)
})

test('a group is opened, closed and joined with the keyboard alone, and is accessible', async ({ page }) => {
  await open(page)
  await page.keyboard.press('Shift+G')
  await landed(page)
  await expect(closed(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(cards(page)).toHaveCount(12)
  await landed(page)
  await page.getByRole('button', { name: 'Show Payments as one card' }).focus()
  await page.keyboard.press('Enter')
  await landed(page)
  await expect(closed(page, 'Payments')).toBeFocused()
  // The message about the import has gone, so that it does not fade while colors are measured.
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0, { timeout: 15_000 })
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([])

  await page.keyboard.press('c')
  const dialog = page.getByRole('dialog', { name: /Connect/ })
  await dialog.getByRole('textbox').or(dialog.getByRole('searchbox')).first().fill('inventory service')
  await dialog.getByRole('button', { name: /Inventory Service/ }).first().click()
  await expect(arrows(page)).toHaveCount(1)
  await page.keyboard.press('F2')
})

test('with reduced motion a group opens and closes at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  await page.keyboard.press('Shift+G')
  await expect(closed(page)).toHaveCount(1)
  expect(await page.locator('.studio-canvas .vue-flow__node').evaluateAll(all => all.flatMap(e => e.getAnimations()).length)).toBe(0)
  await page.keyboard.press('Shift+G')
  await expect(page.locator('.vue-flow__edge')).toHaveCount(SHOP.edges.length)
})

for (const width of [390, 320]) {
  test(`a closed group fits a ${width} px screen and opens with a tap`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 })
    await importDocument(page, SHOP)
    await page.getByRole('button', { name: 'View options', exact: true }).click()
    await page.getByRole('menuitem', { name: /^Show all as one card/ }).click()
    await landed(page)
    const { x, width: wide } = (await closed(page).boundingBox())!
    expect(x).toBeGreaterThanOrEqual(0)
    expect(x + wide).toBeLessThanOrEqual(width)
    await closed(page).getByRole('button', { name: 'Open E-commerce Platform' }).click()
    await expect(cards(page)).toHaveCount(12)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  })
}

test('several items become one card in one step, which one undo takes back', async ({ page }) => {
  await open(page)
  const view = () => page.locator('.vue-flow__viewport').evaluate(e => (e as HTMLElement).style.transform.match(/-?[\d.]+/g)!.map(Number))
  await card(page, 'Inventory Service').click()
  await card(page, 'Inventory DB').click({ modifiers: ['Shift'] })
  await landed(page)
  const before = await view()
  await page.keyboard.press('Shift+G')
  await expect(page.getByRole('textbox', { name: 'Group name' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(closed(page)).toHaveCount(1)
  await landed(page)
  await page.keyboard.press('ControlOrMeta+z')
  await expect(closed(page)).toHaveCount(0)
  await expect(cards(page)).toHaveCount(12)
  await expect(page.locator('.vue-flow__node-archGroup')).toHaveCount(1)
  // The view is back where it was too.
  await landed(page);
  (await view()).forEach((n, i) => expect(Math.abs(n - before[i]!)).toBeLessThan(1.5))
})

test('what happens while a group is still opening or closing leaves nothing half done', async ({ page }) => {
  await open(page)
  // The cards themselves, without the copies that glide into a closing card.
  const real = page.locator('.vue-flow__node-arch[data-id]')
  const lines = page.locator('.vue-flow__edge')
  const view = () => page.locator('.vue-flow__viewport').evaluate(e => (e as HTMLElement).style.transform.match(/-?[\d.]+/g)!.map(Number))
  const [count, start] = [await lines.count(), await view()]
  const expectStart = async () => {
    await landed(page)
    await expect(real).toHaveCount(12)
    await expect(lines).toHaveCount(count)
    await expect.poll(async () => (await view()).every((n, i) => Math.abs(n - start[i]!) < 1.5)).toBe(true)
  }
  // The first use loads the code for it, during which another press would ask for the same thing.
  await page.keyboard.press('Shift+G')
  await expect(real).toHaveCount(0)
  await landed(page)

  // Opened, closed and opened again without waiting.
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+G')
  await expectStart()

  // Closed and taken back on the way: the view goes back with it.
  await page.keyboard.press('Shift+G')
  await page.keyboard.press('ControlOrMeta+z')
  await expectStart()

  // The sidebar opens while the view is still on its way out, and closes again.
  await page.keyboard.press('Shift+G')
  await landed(page)
  await page.keyboard.press('Shift+G')
  await page.getByRole('button', { name: 'Sidebar', exact: true }).click()
  await expect(page.locator('#design-details')).toBeVisible()
  await landed(page)
  await page.locator('#design-details').getByRole('button', { name: 'Close panel' }).click()
  await expect(page.locator('#design-details')).toBeHidden()
  await expectStart()
})

test('an undo while a busy browser has not drawn the move yet takes the view back too', async ({ page }) => {
  // Frames can be made to come late, while timers run on time.
  await page.addInitScript(() => {
    const frame = globalThis.requestAnimationFrame.bind(globalThis)
    globalThis.requestAnimationFrame = callback => ('late' in globalThis ? Number(globalThis.setTimeout(() => frame(callback), 900)) : frame(callback))
  })
  await open(page)
  const view = () => page.locator('.vue-flow__viewport').evaluate(e => (e as HTMLElement).style.transform.match(/-?[\d.]+/g)!.map(Number))
  const start = await view()
  // The first use loads the code for it.
  await page.keyboard.press('Shift+G')
  await expect(closed(page)).toHaveCount(1)
  await landed(page)
  await page.keyboard.press('Shift+G')
  await expect(cards(page)).toHaveCount(12)
  await expect.poll(async () => (await view()).every((n, i) => Math.abs(n - start[i]!) < 1.5)).toBe(true)
  await landed(page)

  await page.evaluate(() => Object.assign(globalThis, { late: true }))
  await page.keyboard.press('Shift+G')
  // Longer than the move takes, and shorter than its first frame.
  await page.waitForTimeout(700)
  await page.keyboard.press('ControlOrMeta+z')
  await page.evaluate(() => Reflect.deleteProperty(globalThis, 'late'))
  // By now the closing move would have been drawn, had the undo not replaced it.
  await page.waitForTimeout(1200)
  await landed(page)
  await expect(page.locator('.vue-flow__node-arch[data-id]')).toHaveCount(12)
  await expect.poll(async () => (await view()).every((n, i) => Math.abs(n - start[i]!) < 1.5)).toBe(true)
})

test('the view goes back only with the group it moved for, and never against the user', async ({ page }) => {
  await open(page)
  const view = () => page.locator('.vue-flow__viewport').evaluate(e => (e as HTMLElement).style.transform.match(/-?[\d.]+/g)!.map(Number))
  const expectView = async (expected: number[]) => (await view()).forEach((n, i) => expect(Math.abs(n - expected[i]!)).toBeLessThan(1.5))
  await page.getByRole('button', { name: 'Show Payments as one card' }).click()
  await landed(page)
  await page.keyboard.press('ControlOrMeta+c')
  await expect(page.getByRole('status').filter({ hasText: /^Copied/ }).first()).toBeAttached()
  const far = await view()
  await closed(page, 'Payments').dblclick()
  await landed(page)
  const near = await view()
  expect(near[2]).not.toBeCloseTo(far[2]!, 2)

  // Another closed group arrives and leaves; the view stays with what was opened.
  await page.mouse.move(720, 420)
  await page.keyboard.press('ControlOrMeta+v')
  await expect(closed(page)).toHaveCount(1)
  await landed(page)
  expect((await view())[2]).toBeCloseTo(near[2]!, 3)
  const pasted = await view()
  await page.keyboard.press('Delete')
  await expect(closed(page)).toHaveCount(0)
  await landed(page)
  await expectView(pasted)

  // Someone who scrolls while the view is on its way has the last word, also when that is undone.
  await page.keyboard.press('ControlOrMeta+z')
  await page.keyboard.press('ControlOrMeta+z')
  await expect(closed(page)).toHaveCount(0)
  await landed(page)
  await deselect(page)
  await page.keyboard.press('Shift+G')
  await expect(closed(page)).toHaveCount(1)
  await page.mouse.move(720, 300)
  await page.mouse.wheel(0, 60)
  await landed(page)
  const chosen = await view()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(closed(page)).toHaveCount(0)
  await landed(page)
  await expectView(chosen)
})

test('a design that opens closed fits its cards, not what is hidden inside', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openDesign(page, 'Wallet and notifications')
  await expect(closed(page)).toHaveCount(2)
  await landed(page)
  await expect.poll(async () => (await closed(page, 'Digital Wallet').boundingBox())!.width).toBeGreaterThan(200)
  for (const name of ['Digital Wallet', 'Notification Hub']) await expect(closed(page, name)).toBeInViewport({ ratio: 1 })
})

test('Enter opens a closed card that has the focus but is not selected', async ({ page }) => {
  await openDesign(page, 'Wallet and notifications')
  await landed(page)
  await closed(page, 'Notification Hub').focus()
  await expect(page.locator('.vue-flow__node.selected')).toHaveCount(0)
  await page.keyboard.press('Enter')
  await expect(cards(page)).toHaveCount(9)
  await landed(page)
  await expect(page.getByRole('group', { name: /Notification Hub/ }).first()).toBeFocused()
})

test('a card that opens leaves the focus alone when the user has gone on meanwhile', async ({ page }) => {
  await openDesign(page, 'Wallet and notifications')
  await landed(page)
  await page.getByRole('button', { name: 'Open Notification Hub' }).click()
  await page.mouse.click(60, 450)
  await expect(cards(page)).toHaveCount(9)
  await landed(page)
  await expect(page.locator('.vue-flow__node:focus')).toHaveCount(0)
})

test('a group keeps its room when an item is dragged out and back, and can be given more', async ({ page }) => {
  await open(page)
  const box = async (item: Locator) => (await item.boundingBox())!
  const payments = frame(page, 'Payments')
  const service = card(page, 'Payment Service')
  // A drag begins where the pointer is after its first move, so that move is a small one, as by hand.
  const carry = async (a: { x: number, y: number }, b: { x: number, y: number }) => {
    await page.mouse.move(a.x, a.y)
    await page.mouse.down()
    await page.mouse.move(a.x + 2, a.y)
    await page.mouse.move(b.x, b.y, { steps: 8 })
    await page.mouse.up()
    await landed(page)
  }
  const start = await box(payments)
  const from = await middle(service)

  // Out of the frame: the frame keeps its size, and what is left in it keeps its place.
  await carry(from, { x: from.x, y: from.y + 330 })
  expect(await box(payments)).toEqual(start)
  // And back in.
  await carry(await middle(service), { x: from.x, y: from.y - 6 })
  expect(await box(payments)).toEqual(start)

  // Selected, its sides and corners change its size, as one step each.
  await payments.getByText('Payments', { exact: true }).click()
  await landed(page)
  const before = await box(payments)
  // The middle of a side has a connection dot, and here a line runs along its left half.
  const side = { x: before.x + before.width * 0.75, y: before.y + before.height }
  await carry(side, { x: side.x, y: side.y + 90 })
  const taller = await box(payments)
  expect(taller.height - before.height).toBeGreaterThan(75)
  expect(taller.width).toBeCloseTo(before.width, 0)
  await expect(cards(page)).toHaveCount(12)

  // It never becomes too small for what is in it.
  const lower = { x: side.x, y: taller.y + taller.height }
  await carry(lower, { x: lower.x, y: lower.y - 280 })
  const small = await box(payments)
  expect(small.height).toBeLessThan(taller.height - 60)
  for (const name of ['Payment Service', 'Payments DB']) {
    const member = await box(card(page, name))
    expect(member.x).toBeGreaterThan(small.x)
    expect(member.y).toBeGreaterThan(small.y)
    expect(member.y + member.height).toBeLessThan(small.y + small.height)
  }
  await page.keyboard.press('ControlOrMeta+z')
  await landed(page)
  expect(await box(payments)).toEqual(taller)

  // The room can be taken away again in one step.
  const details = await openSidebar(page, 'Details')
  // The tools of the item are in Details too, as icons; these are the buttons with words.
  const worded = details.getByRole('button').filter({ has: page.locator('svg') })
  const fit = details.getByRole('button', { name: 'Fit frame to items' })
  const forSeveral = worded.filter({ hasText: /^\s*(Group|Remove from this page|Delete selection)\s*$/ })
  await expect(worded.filter({ hasText: /^\s*Ungroup\s*$/ })).toBeVisible()
  await expect(forSeveral).toHaveCount(0)
  await fit.click()
  await expect(fit).toHaveCount(0)
  await expect(worded.filter({ hasText: /^\s*Ungroup\s*$/ })).toBeVisible()
  await expect(forSeveral).toHaveCount(0)
  await landed(page)
  expect((await box(payments)).height).toBeLessThan(taller.height - 60)
})

test('everything inside a group is selected and moved while its frame stays', async ({ page }) => {
  await open(page)
  const box = async (item: Locator) => (await item.boundingBox())!
  const payments = frame(page, 'Payments')
  const names = ['Payment Service', 'Payments DB', 'Payment Provider']
  const places = () => Promise.all(names.map(name => box(card(page, name))))

  // Room to move in, first.
  await payments.getByText('Payments', { exact: true }).click()
  await landed(page)
  const first = await box(payments)
  const corner = { x: first.x, y: first.y }
  await page.mouse.move(corner.x, corner.y)
  await page.mouse.down()
  await page.mouse.move(corner.x - 2, corner.y)
  await page.mouse.move(corner.x - 10, corner.y - 120, { steps: 6 })
  await page.mouse.up()
  await landed(page)
  await deselect(page)

  const start = await box(payments)
  const [service, database, provider] = await places()
  await card(page, names[0]!).click()
  for (const name of names.slice(1)) await card(page, name).click({ modifiers: ['Shift'] })
  await expect(page.locator('.vue-flow__node-arch.selected')).toHaveCount(3)

  const from = await middle(card(page, names[0]!))
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x, from.y - 2)
  await page.mouse.move(from.x, from.y - 70, { steps: 8 })
  await page.mouse.up()
  await landed(page)
  expect(await box(payments)).toEqual(start)
  const after = await places()
  const moved = after[0]!.y - service!.y
  expect(moved).toBeLessThan(-50)
  expect(after[1]!.y - database!.y).toBeCloseTo(moved, 0)
  expect(after[2]!.y - provider!.y).toBeCloseTo(moved, 0)

  // They are still its members: closing the group takes them along.
  await deselect(page)
  await page.getByRole('button', { name: 'Show Payments as one card' }).click()
  await expect(closed(page, 'Payments')).toContainText('3 parts')
})
