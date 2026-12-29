import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { deflateRawSync } from 'node:zlib'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from './test'
import { addButton, card, catalogLoaded, chooseTool, deselect, drag, fromMore, importDocument, openPage, openSidebar, place, serviceCard, settleToasts, stageCard, tools } from './helpers'

// One canvas for everything: people draw first and say what things are later, any part goes on any
// page, and the plan covers what is there. Whole journeys, as a person would make them.
const REPO = resolve(import.meta.dirname, '../../../..')

interface Json { [key: string]: unknown }
interface Place { x: number, y: number }
interface Exported extends Json {
  name: string
  nodes: { id: string, name: string, kind: string }[]
  edges: { kind: string, source: { nodeId: string }, target: { nodeId: string } }[]
  pages: {
    name: string
    layout: { nodes: (Place & { nodeId: string })[], services?: (Place & { serviceId: string })[], stages?: (Place & { stageId: string })[] }
    annotations: ({ id: string, shape: string, text?: string, includeInPlan?: boolean } & Json)[]
  }[]
  design: { delivery: { services: { id: string, nodeIds: string[] }[], pipeline: { stages: { name: string, dependsOn: string[] }[] } } }
}

const shapes = (page: Page): Locator => page.locator('.vue-flow__node-annotation')
const shape = (page: Page, text: string): Locator => shapes(page).filter({ hasText: text })
const lines = (page: Page): Locator => page.locator('.vue-flow__edge')
const plan = (page: Page): Locator => page.getByRole('dialog', { name: 'Generate plan' })

async function blank(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await expect(page.getByTestId('canvas-empty')).toBeVisible()
}

/** Draws a box with the mouse, types its text and finishes it with Escape. */
async function box(page: Page, text: string, x: number, y: number): Promise<void> {
  await page.keyboard.press('b')
  await drag(page, { x, y }, { x: x + 180, y: y + 90 })
  await page.keyboard.type(text)
  await page.keyboard.press('Escape')
  await expect(shape(page, text)).toHaveCount(1)
}

async function arrow(page: Page, from: Place, to: Place): Promise<void> {
  await page.keyboard.press('a')
  await drag(page, from, to)
}

async function exported(page: Page): Promise<Exported> {
  const download = page.waitForEvent('download')
  await fromMore(page, 'Export project')
  return JSON.parse(readFileSync(await (await download).path(), 'utf8'))
}

/** The plan's files by name, read from the ZIP that Generate downloads. Its entries are stored or deflated. */
async function generate(page: Page): Promise<Map<string, string>> {
  await expect(plan(page).getByTestId('plan-file-name')).toBeVisible({ timeout: 60_000 })
  const download = page.waitForEvent('download')
  await plan(page).getByRole('button', { name: 'Generate ZIP' }).click()
  const bytes = readFileSync(await (await download).path())
  const { inflateRawSync } = await import('node:zlib')
  const files = new Map<string, string>()
  // The central directory names every entry and where its data starts.
  for (let at = bytes.indexOf('PK\x01\x02', 0, 'latin1'); at >= 0; at = bytes.indexOf('PK\x01\x02', at + 46, 'latin1')) {
    const [method, size, nameLength, local] = [bytes.readUInt16LE(at + 10), bytes.readUInt32LE(at + 20), bytes.readUInt16LE(at + 28), bytes.readUInt32LE(at + 42)]
    const start = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28)
    const data = bytes.subarray(start, start + size)
    files.set(bytes.toString('utf8', at + 46, at + 46 + nameLength).replace(/^[^/]*\//, ''), (method === 8 ? inflateRawSync(data) : data).toString('utf8'))
  }
  return files
}

async function expectAccessible(page: Page): Promise<void> {
  await settleToasts(page)
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity).length)).toBe(0)
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([])
}

test('five boxes and four arrows become a plan: three get a type, one stays open, one is left out', async ({ page }) => {
  test.setTimeout(180_000)
  await blank(page)
  await box(page, 'Web shop', 450, 180)
  await box(page, 'Checkout', 750, 180)
  await box(page, 'Orders', 1050, 180)
  await box(page, 'Payments', 750, 420)
  await box(page, 'Ideas', 1050, 420)
  await arrow(page, { x: 620, y: 225 }, { x: 760, y: 225 })
  await arrow(page, { x: 920, y: 225 }, { x: 1060, y: 225 })
  await arrow(page, { x: 840, y: 260 }, { x: 840, y: 430 })
  await arrow(page, { x: 1140, y: 260 }, { x: 1140, y: 430 })
  await expect(shapes(page)).toHaveCount(9)
  // Drawing asked nothing and warned about nothing.
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)

  await page.getByTestId('generate-plan').click()
  await expect(plan(page).getByRole('heading', { name: 'What are these 5 boxes?' })).toBeVisible()
  await expect(plan(page).getByRole('button', { name: 'Generate ZIP' })).toBeDisabled()
  for (const [name, type] of [['Web shop', 'web app'], ['Checkout', 'service'], ['Orders', 'postgres']] as const) {
    await plan(page).getByRole('group', { name }).getByRole('button', { name: 'Choose a type' }).click()
    await page.getByRole('combobox', { name: /Search/ }).fill(type)
    await catalogLoaded(page)
    await page.getByRole('option').first().click()
    await expect(plan(page).getByRole('group', { name })).toHaveCount(0)
  }
  await plan(page).getByRole('group', { name: 'Payments' }).getByRole('button', { name: 'Not decided' }).click()
  await plan(page).getByRole('group', { name: 'Ideas' }).getByRole('button', { name: 'Leave out' }).click()
  const files = await generate(page)
  const everything = [...files].filter(([name]) => name.endsWith('.md')).map(([, text]) => text).join('\n')
  for (const name of ['Web shop', 'Checkout', 'Orders', 'Payments']) expect(everything).toContain(name)
  expect(everything).not.toContain('Ideas')
  expect(files.get('open-decisions.md')).toContain('Payments')

  // What was drawn is the design now: three cards in place of three boxes, and nothing twice.
  await page.keyboard.press('Escape')
  await expect(plan(page)).toBeHidden()
  await expect(page.locator('.vue-flow__node-arch')).toHaveCount(3)
  await expect(lines(page)).toHaveCount(2)
  const doc = await exported(page)
  expect(doc.nodes.map(n => [n.name, n.kind])).toEqual([['Web shop', 'webApp'], ['Checkout', 'service'], ['Orders', 'database']])
  expect(doc.edges.map(e => e.kind)).toEqual(['uses', 'persistence'])
  expect(doc.pages[0]!.annotations.filter(a => a.shape !== 'arrow').map(a => [a.text, a.includeInPlan])).toEqual([['Payments', true], ['Ideas', false]])
})

test('a service, a database, a cloud service and a deploy stage live on one page of one plan', async ({ page }) => {
  test.setTimeout(180_000)
  await blank(page)
  await place(page, 'Service', { at: { x: 520, y: 220 } })
  await place(page, 'Database', { at: { x: 960, y: 220 } })
  await place(page, 'container apps', { at: { x: 520, y: 480 } })
  await place(page, 'deploy', { at: { x: 960, y: 480 } })
  await expect(page.locator('.vue-flow__node-arch')).toHaveCount(4)
  await deselect(page)

  await arrow(page, { x: 520, y: 220 }, { x: 960, y: 220 })
  await expect(lines(page)).toHaveAttribute('aria-label', 'SQL connection from Service to Database')
  // A component joined to a cloud service runs on it.
  await arrow(page, { x: 520, y: 235 }, { x: 520, y: 480 })
  await expect(lines(page)).toHaveCount(2)
  const doc = await exported(page)
  expect(doc.pages).toHaveLength(1)
  expect(doc.design.delivery.services).toMatchObject([{ nodeIds: [doc.nodes.find(n => n.kind === 'service')!.id] }])
  expect(doc.design.delivery.pipeline.stages).toHaveLength(1)

  await page.getByTestId('generate-plan').click()
  const files = await generate(page)
  expect([...files.keys()]).toEqual(expect.arrayContaining(['technical-design.md', 'deployment.md', 'pipeline.md']))
  expect(files.get('deployment.md')).toContain('Container Apps')
  const diagram = files.get('architecture.svg')!
  for (const name of ['Service', 'Database', 'Deploy']) expect(diagram).toContain(name)
  expect(diagram).toContain('Container Apps')
})

test('a box with arrows becomes a component and undo brings everything back exactly', async ({ page }) => {
  await blank(page)
  await box(page, 'Checkout', 450, 200)
  await box(page, 'Orders', 850, 200)
  await arrow(page, { x: 610, y: 245 }, { x: 870, y: 245 })
  const before = await exported(page)

  await shape(page, 'Checkout').click()
  await page.keyboard.press('/')
  await page.getByRole('combobox', { name: /Search/ }).fill('service')
  await page.keyboard.press('Enter')
  await expect(card(page, 'Checkout')).toBeVisible()
  await expect(shapes(page)).toHaveCount(2)
  const converted = await exported(page)
  expect(converted.nodes).toMatchObject([{ name: 'Checkout', kind: 'service' }])
  const { x, y } = before.pages[0]!.annotations.find(a => a.text === 'Checkout') as unknown as Place
  expect(converted.pages[0]!.layout.nodes).toMatchObject([{ x, y }])

  await page.keyboard.press('ControlOrMeta+z')
  await expect(card(page, 'Checkout')).toHaveCount(0)
  const after = await exported(page)
  expect({ ...after, updatedAt: '' }).toEqual({ ...before, updatedAt: '' })
})

test('a mixed selection is copied into another project with its lines', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium lets a test grant access to the system clipboard.')
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await blank(page)
  await place(page, 'Service', { at: { x: 520, y: 220 } })
  await place(page, 'Database', { at: { x: 960, y: 220 } })
  await box(page, 'Rules', 450, 420)
  await arrow(page, { x: 520, y: 220 }, { x: 960, y: 220 })
  await arrow(page, { x: 540, y: 430 }, { x: 520, y: 230 })
  await deselect(page)
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('ControlOrMeta+c')
  await expect(page.getByRole('status').filter({ hasText: /^Copied/ }).first()).toBeAttached()
  const source = await exported(page)

  const other = await page.context().newPage()
  await blank(other)
  await other.locator('#main').focus()
  await other.keyboard.press('ControlOrMeta+v')
  await expect(other.locator('.vue-flow__node-arch')).toHaveCount(2)
  await expect(shapes(other)).toHaveCount(2)
  await expect(lines(other)).toHaveAttribute('aria-label', 'SQL connection from Service to Database')
  const copy = await exported(other)
  expect(copy.nodes.map(n => n.name)).toEqual(source.nodes.map(n => n.name))
  // A copy is its own thing: nothing refers back to the project it came from.
  expect(copy.nodes.some(n => source.nodes.some(s => s.id === n.id))).toBe(false)
  await other.keyboard.press('ControlOrMeta+z')
  await expect(other.locator('.vue-flow__node')).toHaveCount(0)
})

const RELEASED = [
  { file: 'wallet.v1.0.1', what: 'a project of 1.0.1 with simulation settings' },
  { file: 'cloud-azure.v1.5.1', what: 'a project of 1.5.1 with an architecture and a cloud page' },
  { file: 'build-and-deploy.v1.5.1', what: 'a project of 1.5.1 with a pipeline and a cloud page' },
]
for (const { file, what } of RELEASED) {
  const read = (): Exported => JSON.parse(readFileSync(resolve(REPO, `packages/model/fixtures/released/${file}.cascade.json`), 'utf8'))
  /** Every card of a page with its place, by name order-free. */
  const places = (doc: Exported) => doc.pages.map(p => [p.name, [
    ...p.layout.nodes.map(({ nodeId, x, y }) => [nodeId, x, y]),
    ...(p.layout.services ?? []).map(({ serviceId, x, y }) => [serviceId, x, y]),
    ...(p.layout.stages ?? []).map(({ stageId, x, y }) => [stageId, x, y]),
  ]])

  test(`${what} opens with every page as it was`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    const doc = read()
    await importDocument(page, doc)
    for (const [index, item] of doc.pages.entries()) {
      if (doc.pages.length > 1) await openPage(page, item.name)
      await expect(page.locator('.vue-flow__node-arch'), item.name).toHaveCount((places(doc)[index]![1] as unknown[]).length)
    }
    const opened = await exported(page)
    expect(places(opened)).toEqual(places(doc))
    expect(opened.nodes.map(n => [n.id, n.name, n.kind])).toEqual(doc.nodes.map(n => [n.id, n.name, n.kind]))
    expect(opened.design.delivery.services ?? []).toHaveLength(doc.design.delivery.services?.length ?? 0)
    expect(opened.design.delivery.pipeline.stages).toHaveLength(doc.design.delivery.pipeline.stages.length)
    const side = await openSidebar(page, 'Review')
    await expect(side.getByText(/^(No issues found|\d+ )/).first()).toBeVisible({ timeout: 60_000 })
  })

  test(`a share link to ${what} still opens`, async ({ page }) => {
    const doc = read()
    await page.goto(`/app/open#d=1.${deflateRawSync(Buffer.from(JSON.stringify(doc))).toString('base64url')}`)
    await expect(page.getByRole('heading', { level: 1, name: doc.name })).toBeVisible()
    await page.getByRole('button', { name: 'Save a copy' }).click()
    await expect(page).toHaveURL(/\/app\/p\/[^/]+\/design$/)
    expect(places(await exported(page))).toEqual(places(doc))
  })
}

test('requirements of a component, a connection and the whole system reach the plan', async ({ page }) => {
  test.setTimeout(180_000)
  await blank(page)
  await place(page, 'Service', { at: { x: 520, y: 220 } })
  await place(page, 'Database', { at: { x: 960, y: 220 } })
  await deselect(page)
  await arrow(page, { x: 520, y: 220 }, { x: 960, y: 220 })
  const add = async (text: string) => {
    const side = await openSidebar(page, 'Details')
    await side.getByRole('tab', { name: 'Requirements' }).click()
    await side.getByRole('button', { name: 'Add requirement' }).click()
    await side.getByRole('textbox', { name: 'Requirement', exact: true }).fill(text)
    await side.getByRole('button', { name: 'Save requirement' }).click()
    await expect(side.getByText(text)).toBeVisible()
    await deselect(page)
  }
  await add('Orders are saved exactly once')
  await card(page, 'Service').click()
  await add('Answers while the database restarts')
  await add('Everyone in Europe can use it')

  await page.getByTestId('generate-plan').click()
  const files = await generate(page)
  const text = [...files].filter(([name]) => name.endsWith('.md')).map(([, content]) => content).join('\n')
  for (const requirement of ['Orders are saved exactly once', 'Answers while the database restarts', 'Everyone in Europe can use it']) expect(text).toContain(requirement)
})

test('the keyboard alone draws, joins, types and plans, with nothing for axe to report', async ({ browserName, page }) => {
  test.setTimeout(180_000)
  await blank(page)
  // A first box in the middle of the view, then connected ones beside it.
  await page.keyboard.press('b')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Web shop')
  await page.keyboard.press('Escape')
  await page.keyboard.press('ControlOrMeta+ArrowRight')
  await page.keyboard.type('Checkout')
  await page.keyboard.press('Escape')
  await page.keyboard.press('ControlOrMeta+ArrowDown')
  await page.keyboard.type('Orders')
  await page.keyboard.press('Escape')
  await expect(shapes(page)).toHaveCount(5)
  await expectAccessible(page)

  // The selected box gets its type from the search.
  await page.keyboard.press('/')
  await page.keyboard.type('postgres')
  await expect(page.getByRole('option', { name: /^Database/ }).first()).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Enter')
  await expect(card(page, 'Orders')).toBeVisible()

  // Join it back to the first box from the list of items.
  await page.keyboard.press('c')
  const dialog = page.getByRole('dialog', { name: 'Connect Orders to…' })
  await expect(dialog).toBeVisible()
  await page.keyboard.type('web')
  // Safari on macOS moves to buttons with Option + Tab.
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
  await expect(dialog.getByRole('button', { name: /Web shop/ })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeHidden()
  await expect(shapes(page)).toHaveCount(5)

  await page.getByTestId('generate-plan').focus()
  await page.keyboard.press('Enter')
  await expect(plan(page).getByRole('heading', { name: 'What are these 2 boxes?' })).toBeVisible()
  await expectAccessible(page)
  await plan(page).getByRole('button', { name: 'All not decided' }).focus()
  await page.keyboard.press('Enter')
  const file = plan(page).getByTestId('plan-file-name')
  await expect(file).toBeVisible({ timeout: 60_000 })
  const download = page.waitForEvent('download')
  await plan(page).getByRole('button', { name: 'Generate ZIP' }).focus()
  await page.keyboard.press('Enter')
  expect((await download).suggestedFilename()).toBe((await file.textContent())!.trim())
})

test('what is typed before the code for text and search has loaded is kept', async ({ page }) => {
  await blank(page)
  await page.waitForLoadState('networkidle')
  // Everything that loads from here on takes a while, as on a slow connection.
  await page.route('**/_nuxt/**', async (route) => {
    await new Promise(resolve => setTimeout(resolve, 600))
    await route.continue()
  })
  await page.keyboard.press('b')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Web shop')
  await page.keyboard.press('Escape')
  await page.keyboard.press('ControlOrMeta+ArrowRight')
  await page.keyboard.type('Orders')
  await page.keyboard.press('Escape')
  await page.keyboard.press('/')
  await page.keyboard.type('postgres')
  await expect(page.getByRole('combobox', { name: /Search/ })).toHaveValue('postgres')
  await expect(shape(page, 'Web shop')).toHaveCount(1)
  await expect(shape(page, 'Orders')).toHaveCount(1)
})

test.describe('drawing stays out of the way', () => {
  test('one click from the home page to an empty canvas that asks nothing', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('main').getByRole('link', { name: 'Open the canvas' }).first().click()
    await expect(page.getByTestId('canvas-empty')).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('textbox')).toHaveCount(0)
  })

  test('an arrow stays attached to both boxes when one moves, and each action is one undo', async ({ page }) => {
    await blank(page)
    await box(page, 'One', 450, 200)
    await box(page, 'Two', 850, 200)
    await arrow(page, { x: 610, y: 245 }, { x: 870, y: 245 })
    await deselect(page)
    await drag(page, { x: 940, y: 275 }, { x: 940, y: 475 })
    const doc = await exported(page)
    const [one, two, line] = ['One', 'Two', undefined].map(text => doc.pages[0]!.annotations.find(a => (text ? a.text === text : a.shape === 'arrow'))!)
    expect(line).toMatchObject({ start: { kind: 'shape', id: one!.id }, end: { kind: 'shape', id: two!.id } })
    // Move, arrow, second box (drawn and written), first box: undone one after the other.
    const undo = () => page.keyboard.press('ControlOrMeta+z')
    await undo()
    await expect.poll(async () => (await shape(page, 'Two').boundingBox())!.y).toBeLessThan(260)
    await undo()
    await expect(shapes(page)).toHaveCount(2)
  })

  for (const what of ['box', 'component'] as const) {
    test(`a ${what} moves, resizes, is duplicated, copied, styled and deleted in the same way`, async ({ page }) => {
      await blank(page)
      if (what === 'box') await box(page, 'Item', 600, 300)
      else await place(page, 'Service', { at: { x: 700, y: 350 } })
      const items = what === 'box' ? shapes(page) : page.locator('.vue-flow__node-arch')
      const first = items.first()
      const size = async () => (await first.boundingBox())!
      await first.click()

      const start = await size()
      await drag(page, { x: start.x + 20, y: start.y + 20 }, { x: start.x + 80, y: start.y + 60 })
      await expect.poll(async () => (await size()).x).toBeGreaterThan(start.x + 40)

      // What is let go glides into place, and its corner is taken hold of where it comes to rest.
      await expect.poll(() => first.evaluate(card => (card as HTMLElement).style.translate)).toBe('')
      const moved = await size()
      const corner = { x: moved.x + moved.width, y: moved.y + moved.height }
      await drag(page, corner, { x: corner.x + 80, y: corner.y + 60 })
      await expect.poll(async () => (await size()).width).toBeGreaterThan(moved.width + 50)

      await page.keyboard.press('ControlOrMeta+d')
      await expect(items).toHaveCount(2)
      await page.keyboard.press('ControlOrMeta+z')
      await expect(items).toHaveCount(1)
      const at = await size()
      await page.keyboard.down('Alt')
      await drag(page, { x: at.x + 20, y: at.y + 20 }, { x: at.x + 20, y: at.y + 220 })
      await page.keyboard.up('Alt')
      await expect(items).toHaveCount(2)

      const bar = page.getByTestId('selection-panel').getByRole('toolbar', { name: 'Style' })
      await bar.getByRole('button', { name: /^Color/ }).click()
      await page.getByRole('radio', { name: 'Violet' }).first().click()
      await page.keyboard.press('Escape')
      await expect(bar.getByRole('button', { name: /^Color: violet/i })).toBeVisible()
      await page.getByTestId('selection-panel').getByRole('button', { name: 'Delete' }).click()
      await expect(items).toHaveCount(1)
    })
  }

  test('a kept tool draws several, and the eraser and the pen work without a word', async ({ page }) => {
    await blank(page)
    await page.keyboard.press('k')
    await chooseTool(page, 'Oval')
    for (const x of [450, 700, 950]) await drag(page, { x, y: 200 }, { x: x + 120, y: 290 })
    await expect(shapes(page)).toHaveCount(3)
    await page.keyboard.press('k')
    await page.keyboard.press('p')
    await drag(page, { x: 450, y: 500 }, { x: 700, y: 560 })
    await expect(shapes(page)).toHaveCount(4)
    await page.keyboard.press('e')
    await drag(page, { x: 430, y: 245 }, { x: 1100, y: 245 })
    await expect(shapes(page)).toHaveCount(1)
    await page.keyboard.press('ControlOrMeta+z')
    await expect(shapes(page)).toHaveCount(4)
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)
  })
})

test.describe('the pen, held still before it is lifted', () => {
  type Point = { x: number, y: number }
  const clean = (page: Page) => page.getByTestId('clean-shape')
  const drawn = (page: Page, shape: string) => page.locator(`.vue-flow__node-annotation .annotation[data-shape="${shape}"]`)

  /** Draws through the points without lifting the pen. */
  async function sketch(page: Page, points: readonly Point[]): Promise<void> {
    await page.mouse.move(points[0]!.x, points[0]!.y)
    await page.mouse.down()
    for (const point of points.slice(1)) await page.mouse.move(point.x, point.y, { steps: 8 })
  }
  const roughBox = (x: number, y: number): Point[] => [{ x, y }, { x: x + 203, y: y + 5 }, { x: x + 198, y: y + 104 }, { x: x - 4, y: y + 99 }, { x: x + 3, y: y + 6 }]

  test('makes a clean box, oval and arrow, and the arrow joins what it touches', async ({ page }) => {
    await blank(page)
    await page.keyboard.press('p')
    await sketch(page, roughBox(300, 250))
    await expect(clean(page)).toBeVisible()
    await expect(page.getByTestId('canvas-hint')).toContainText('Let go for a clean box')
    await page.mouse.up()
    await expect(drawn(page, 'rectangle')).toHaveCount(1)

    await sketch(page, Array.from({ length: 33 }, (_, i) => ({ x: 800 + 100 * Math.cos(i / 32 * 2 * Math.PI), y: 300 + 55 * Math.sin(i / 32 * 2 * Math.PI) })))
    await expect(clean(page)).toBeVisible()
    await page.mouse.up()
    await expect(drawn(page, 'ellipse')).toHaveCount(1)

    await sketch(page, [{ x: 512, y: 302 }, { x: 688, y: 298 }, { x: 660, y: 282 }])
    await expect(clean(page)).toBeVisible()
    await page.mouse.up()
    await expect(drawn(page, 'arrow')).toHaveCount(1)
    // The pen is still chosen, and each shape is one step to undo.
    await expect(tools(page).getByRole('button', { name: 'Pen', exact: true })).toHaveAttribute('aria-pressed', 'true')
    const { x } = (await drawn(page, 'rectangle').boundingBox())!
    await page.keyboard.press('s')
    await drag(page, { x: 400, y: 260 }, { x: 400, y: 460 })
    await expect.poll(async () => (await drawn(page, 'arrow').boundingBox())!.height).toBeGreaterThan(60)
    expect((await drawn(page, 'rectangle').boundingBox())!.x).toBeCloseTo(x, -1)
    for (let i = 0; i < 2; i++) await page.keyboard.press('ControlOrMeta+z')
    await expect(drawn(page, 'arrow')).toHaveCount(0)
    await expect(drawn(page, 'ellipse')).toHaveCount(1)
  })

  test('keeps the line as drawn without the pause, when it goes on, and when it is no shape', async ({ page }) => {
    await blank(page)
    await page.keyboard.press('p')
    await sketch(page, roughBox(300, 250))
    await page.mouse.up()
    await expect(drawn(page, 'draw')).toHaveCount(1)

    await sketch(page, roughBox(700, 250))
    await expect(clean(page)).toBeVisible()
    await page.mouse.move(760, 330, { steps: 6 })
    await expect(clean(page)).toHaveCount(0)
    await page.mouse.up()
    await expect(drawn(page, 'draw')).toHaveCount(2)

    await sketch(page, [{ x: 300, y: 450 }, { x: 340, y: 560 }, { x: 380, y: 450 }, { x: 420, y: 560 }, { x: 460, y: 450 }])
    await page.waitForTimeout(700)
    await expect(clean(page)).toHaveCount(0)
    await page.mouse.up()
    await expect(drawn(page, 'draw')).toHaveCount(3)
    await expect(drawn(page, 'rectangle')).toHaveCount(0)
  })
})

test('every kind of part joins the page it is placed on, whatever is there already', async ({ page }) => {
  await blank(page)
  await place(page, 'Amazon S3')
  await place(page, 'test stage')
  await place(page, 'Cache')
  await box(page, 'Later', 250, 650)
  await expect(serviceCard(page, 'Amazon S3')).toBeVisible()
  await expect(stageCard(page, 'Test')).toBeVisible()
  await expect(card(page, 'Cache')).toBeVisible()
  // The first cloud service set the project's cloud; nobody was asked for one.
  expect((await exported(page)).design.delivery).toMatchObject({ services: [{ mappingId: 'amazon-s3' }] })
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(addButton(page)).toBeEnabled()
})
