import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from './test'
import { addButton, card, catalogLoaded, chooseCloud, chooseTool, drag, fitCanvas, fromMore, importDocument, openPage, openProjectSection, openSidebar, place, serviceCard, settled, settleToasts, showParts, showView } from './helpers'

// Cloud services on the canvas: on their own or beside the components they run, against the static
// build with the real engine.
const REPO = resolve(import.meta.dirname, '../../../..')
const read = (name: string) => JSON.parse(readFileSync(join(REPO, `packages/model/fixtures/readiness/${name}.cascade.json`), 'utf8'))
const example = (name: string) => JSON.parse(readFileSync(join(REPO, `packages/model/examples/${name}.cascade.json`), 'utf8'))
const undo = (page: Page) => page.getByRole('button', { name: /^Undo/ }).first()
const cards = (page: Page) => page.locator('.vue-flow__node-arch')
const centre = async (locator: Locator) => {
  const box = (await locator.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
/** Draws an arrow from one card to another. */
async function connect(page: Page, from: string, to: string): Promise<void> {
  await chooseTool(page, 'Arrow')
  await drag(page, await centre(card(page, from)), await centre(card(page, to)))
}
const edges = (page: Page) => page.locator('.vue-flow__edge')

/** Opens an empty canvas, and chooses a cloud for it when one is given. */
async function startCloud(page: Page, cloud?: string): Promise<void> {
  await page.goto('/app/sketch')
  await expect(page.getByTestId('canvas-empty')).toBeVisible()
  if (!cloud) return
  await chooseCloud(page, cloud)
  await page.getByRole('button', { name: 'Sidebar', exact: true }).click()
}

async function exported(page: Page): Promise<{ path: string, doc: ReturnType<typeof read> }> {
  const download = page.waitForEvent('download')
  await fromMore(page, 'Export project')
  const path = join(mkdtempSync(join(tmpdir(), 'cascade-cloud-')), 'cloud.cascade.json')
  await (await download).saveAs(path)
  return { path, doc: JSON.parse(readFileSync(path, 'utf8')) }
}

async function expectAccessible(page: Page): Promise<void> {
  // A popover sampled while it fades in reports contrast it does not have once shown.
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity).length)).toBe(0)
  await settleToasts(page)
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([])
}

/** Generates the plan in the browser and with the CLI from the same project, and compares the archives. */
async function expectSamePlan(page: Page): Promise<string[]> {
  const { path } = await exported(page)
  await page.getByTestId('generate-plan').click()
  const plan = page.getByRole('dialog', { name: /^Generate plan$/ })
  await expect(plan.getByTestId('plan-file-name')).toBeVisible({ timeout: 60_000 })
  const files = await plan.getByRole('list', { name: 'Files in the ZIP' }).getByRole('listitem').allTextContents()
  const download = page.waitForEvent('download')
  await plan.getByRole('button', { name: 'Generate ZIP' }).click()
  const zip = `${path}.browser.zip`
  await (await download).saveAs(zip)
  const native = `${path}.native.zip`
  execFileSync('dotnet', ['run', '--project', join(REPO, 'engine/src/Cascade.Cli'), '-c', 'Release', '--', 'plan', path, '--out', native], { stdio: 'pipe' })
  const hash = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex')
  expect(hash(zip)).toBe(hash(native))
  return files.map(f => f.trim())
}

test.describe('an empty canvas', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
  })

  test('the first service chooses the cloud; services are connected, named in own words and exported', async ({ page }) => {
    test.setTimeout(240_000)
    await startCloud(page)
    await place(page, 'secrets manager', { name: /^AWS Secrets Manager/, at: { x: 600, y: 300 } })
    await expect(card(page, 'AWS Secrets Manager')).toContainText('Security and identity')
    // From here on, only this cloud's services are offered.
    await page.keyboard.press('/')
    await page.getByTestId('add-search').getByRole('combobox').fill('container')
    await expect(page.getByRole('option', { name: /ECS on Fargate/ })).toBeVisible()
    await expect(page.getByRole('option', { name: /Cloud Run|Container Apps/ })).toHaveCount(0)
    await page.keyboard.press('Escape')
    await place(page, 'fargate', { at: { x: 1000, y: 300 } })

    await page.mouse.click(700, 650)
    await page.keyboard.press('/')
    const search = page.getByTestId('add-search').getByRole('combobox')
    await expect(search).toBeFocused()
    await search.fill('Cloudflare DNS')
    await catalogLoaded(page.getByTestId('add-search'))
    const own = page.getByRole('option', { name: /Cloud service “Cloudflare DNS”/ })
    await expect(own).toContainText('Cascade does not check it.')
    await own.click()
    await expect(card(page, 'Cloudflare DNS')).toContainText('Other service')

    await connect(page, 'Amazon ECS on Fargate', 'AWS Secrets Manager')
    await expect(edges(page)).toHaveCount(1)
    await page.locator('[data-edit-connection]').click()
    const label = page.locator('#design-details [data-connection-label] input')
    await expect(label).toBeFocused()
    await label.fill('reads keys')
    await label.press('Enter')
    await expect(page.locator('[data-edge-label]')).toHaveText('reads keys')

    const { doc } = await exported(page)
    expect(doc.pages).toHaveLength(1)
    expect(doc.pages[0]).not.toHaveProperty('kind')
    expect(doc.nodes).toEqual([])
    expect(doc.design.delivery).toMatchObject({ target: 'aws', targetDecision: { status: 'confirmed', source: 'user' } })
    expect(doc.design.delivery.services.map((s: { mappingId?: string, customService?: string }) => s.mappingId ?? s.customService)).toEqual(['aws-secrets-manager', 'aws-ecs-fargate', 'Cloudflare DNS'])
    const files = await expectSamePlan(page)
    expect(files).toEqual(expect.arrayContaining(['cloud-design.md', 'design.json', 'cloud.svg']))
    expect(files).not.toContain('architecture.svg')
  })

  test('a service in own words needs no cloud', async ({ page }) => {
    await startCloud(page)
    await place(page, 'A server in the office', { name: /Cloud service “A server in the office”/, at: { x: 700, y: 300 } })
    await expect(card(page, 'A server in the office')).toBeVisible()
    const { doc } = await exported(page)
    expect(doc.design.delivery.target).toBeUndefined()
  })

  test('is saved, reopened and undone', async ({ page }) => {
    await startCloud(page)
    await place(page, 'key vault', { at: { x: 700, y: 300 } })
    await place(page, 'virtual network', { at: { x: 1100, y: 300 } })
    await undo(page).click()
    await expect(cards(page)).toHaveCount(1)
    await expect(page).not.toHaveURL(/sketch=1/)
    await expect(page.getByText('Unsaved changes')).toHaveCount(0)
    await page.reload()
    await expect(card(page, 'Azure Key Vault')).toBeVisible()
  })

  test('works offline once the page has loaded', async ({ page, context }) => {
    await startCloud(page)
    await place(page, 'secret manager', { name: /^Secret Manager/, at: { x: 700, y: 300 } })
    await openSidebar(page, 'Details')
    await settled(page)
    await context.setOffline(true)
    await place(page, 'dns', { at: { x: 600, y: 600 } })
    await expect(cards(page)).toHaveCount(2)
    await context.setOffline(false)
  })

  test('the old address for a cloud design opens the same empty canvas', async ({ page }) => {
    await page.goto('/app/sketch?start=cloud')
    await expect(page.getByRole('heading', { name: 'Draw your system' })).toBeVisible()
  })
})

test.describe('starting from an architecture', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
  })

  test('suggests services, confirms them, changes cloud, and each is one step to undo', async ({ page }) => {
    await importDocument(page, example('ecommerce'))
    const components = await cards(page).count()
    const details = await openProjectSection(page, 'Cloud')
    const suggest = details.getByTestId('suggest-services')
    await expect(suggest).toBeDisabled()
    await expect(suggest).toHaveAccessibleDescription('Choose a cloud first.')
    await chooseCloud(page, 'Azure')
    await suggest.click()
    await expect(cards(page)).toHaveCount(components + 10)
    await expect(serviceCard(page, 'Order Service')).toContainText('Proposed: Container Apps')
    // Every card is in view, and none covers another.
    const boxes = () => cards(page).evaluateAll(all => all.map(el => el.getBoundingClientRect().toJSON() as DOMRect))
    await expect.poll(async () => (await boxes()).every(b => b.left >= 0 && b.right <= 1440 && b.top >= 0 && b.bottom <= 900)).toBe(true)
    const all = await boxes()
    expect(all.filter((a, i) => all.some((b, j) => j > i && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom))).toEqual([])

    await details.getByTestId('confirm-suggestions').click()
    await expect(serviceCard(page, 'Order Service')).not.toContainText('Proposed')
    await chooseCloud(page, 'AWS')
    await expect(serviceCard(page, 'Order Service')).toContainText('Proposed: Amazon ECS on Fargate')
    await undo(page).click()
    await expect(serviceCard(page, 'Order Service')).toContainText('Container Apps')
    await undo(page).click()
    await expect(serviceCard(page, 'Order Service')).toContainText('Proposed: Container Apps')
    await undo(page).click()
    await expect(cards(page)).toHaveCount(components)
  })

  test('added cards come into view on a slow computer too', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only Chromium can slow the processor down.')
    await importDocument(page, example('ecommerce'))
    const components = await cards(page).count()
    const details = await chooseCloud(page, 'Azure')
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 })
    await details.getByTestId('suggest-services').click()
    await expect(cards(page)).toHaveCount(components + 10)
    await expect.poll(() => cards(page).evaluateAll(all => all.filter((el) => {
      const b = el.getBoundingClientRect()
      return b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > innerHeight
    }).length)).toBe(0)
  })

  test('the services a design has but does not show are put on the canvas in one step', async ({ page }) => {
    await importDocument(page, read('delivery'))
    const components = await cards(page).count()
    const details = await openProjectSection(page, 'Cloud')
    await expect(details.getByTestId('hidden-services')).toContainText('6 services are not on this page')
    await showParts(page, 'service')
    await expect(cards(page)).toHaveCount(components + 6)
    // A line shows which component runs where.
    await expect(edges(page).filter({ has: page.locator('[data-edge-kind="runs"]') }).or(page.locator('.vue-flow__edge[data-id^="runs:"]')).first()).toBeAttached()
    await undo(page).click()
    await expect(cards(page)).toHaveCount(components)
  })

  test('a component moves to the service that takes it, and deleting it leaves the service', async ({ page }) => {
    await importDocument(page, read('delivery'))
    await showParts(page, 'service')
    const details = await openSidebar(page, 'Details')
    await serviceCard(page, 'Notification API').click()
    const worker = details.getByRole('checkbox', { name: /^Delivery Worker/ })
    await worker.check()
    let { doc } = await exported(page)
    const serving = (id: string) => doc.design.delivery.services.filter((s: { nodeIds: string[] }) => s.nodeIds.includes(id))
    expect(serving('n-delivery')).toHaveLength(1)
    expect(serving('n-delivery')[0].nodeIds).toEqual(['n-api', 'n-delivery'])

    await page.locator('.vue-flow__node-arch[data-id="n-api"]').click()
    await page.keyboard.press('Delete')
    ;({ doc } = await exported(page))
    expect(serving('n-delivery')[0].nodeIds).toEqual(['n-delivery'])
  })
})

test('an environment records what differs, for one service', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('delivery'))
  await showParts(page, 'service')
  const details = await openProjectSection(page, 'Environments')
  await details.getByTestId('add-environment').click()
  const name = details.locator('details').filter({ has: page.getByRole('heading', { name: 'Environments', exact: true }) }).getByLabel('Name', { exact: true }).last()
  await name.fill('Load test')
  // A space typed on the way to a second word is kept while typing.
  await name.press('End')
  await name.pressSequentially(' two')
  await expect(name).toHaveValue('Load test two')

  await serviceCard(page, 'Notification API').click()
  const own = details.getByRole('group', { name: 'Load test two' })
  await own.getByRole('textbox', { name: 'Size' }).fill('Smallest')
  await own.getByRole('textbox', { name: 'Size' }).press('Enter')
  await own.getByRole('switch', { name: 'Own number of copies' }).click()
  await own.getByRole('switch', { name: 'Used here' }).scrollIntoViewIfNeeded()
  await details.getByRole('group', { name: 'Development' }).getByRole('switch', { name: 'Used here' }).click()
  const { doc } = await exported(page)
  const [dev] = doc.design.delivery.environments
  const environments = doc.design.delivery.services.find((s: { nodeIds: string[] }) => s.nodeIds.includes('n-api')).environments
  expect(environments).toContainEqual({ environmentId: dev.id, used: false })
  expect(environments.find((e: { size?: string }) => e.size)).toMatchObject({ used: true, size: 'Smallest', scaling: { minReplicas: 1, maxReplicas: 5 } })
  expect(doc.design.delivery.environments.at(-1).name).toBe('Load test two')
})

test('services are added, connected, renamed and deleted with the keyboard alone', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari moves focus to buttons with Tab only when the system setting allows it.')
  await page.setViewportSize({ width: 1440, height: 900 })
  await startCloud(page)
  // The cloud can be chosen first by keyboard too, and the field keeps focus.
  await openProjectSection(page, 'Cloud')
  const mainCloud = page.locator('#design-details').getByRole('combobox', { name: 'Main cloud' })
  await expect(mainCloud).toBeEnabled({ timeout: 60_000 })
  await mainCloud.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('option', { name: 'AWS', exact: true }).press('Enter')
  await expect(mainCloud).toHaveText('AWS')
  await expect(mainCloud).toBeFocused()
  // A select keeps printable keys for itself, so the shortcuts start from the canvas.
  await page.locator('#main').focus()
  for (const text of ['secrets', 'fargate']) {
    await page.keyboard.press('/')
    await expect(page.getByTestId('add-search').getByRole('combobox')).toBeFocused()
    await page.keyboard.type(text)
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('add-search')).toBeHidden()
  }
  await expect(cards(page)).toHaveCount(2)

  // What was just added is selected and has the focus, so it can be connected right away.
  await expect(card(page, 'Amazon ECS on Fargate')).toBeFocused()
  await page.keyboard.press('c')
  const targets = page.getByRole('dialog', { name: 'Connect Amazon ECS on Fargate to…' })
  await targets.getByRole('button', { name: 'AWS Secrets Manager', exact: true }).press('Enter')
  await expect(edges(page)).toHaveCount(1)

  await card(page, 'AWS Secrets Manager').focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('F2')
  const field = page.locator('.studio-canvas input').or(page.locator('[data-service-name] input')).first()
  await expect(field).toBeFocused()
  await field.fill('App secrets')
  await page.keyboard.press('Enter')
  await expect(card(page, 'App secrets')).toBeVisible()
  await card(page, 'App secrets').focus()
  await page.keyboard.press('Delete')
  await expect(cards(page)).toHaveCount(1)
  await expect(edges(page)).toHaveCount(0)
})

test('services are duplicated, grouped, framed and removed from one page only', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('delivery'))
  await showParts(page, 'service')
  const all = 15
  await expect(cards(page)).toHaveCount(all)
  await serviceCard(page, 'Message Broker').click()
  await page.keyboard.press('ControlOrMeta+d')
  await expect(cards(page)).toHaveCount(all + 1)
  await page.keyboard.press('ControlOrMeta+g')
  await expect(page.locator('.vue-flow__node-archGroup')).toHaveCount(1)
  await undo(page).click()
  await undo(page).click()
  await expect(cards(page)).toHaveCount(all)

  const details = await openSidebar(page, 'Details')
  await serviceCard(page, 'Message Broker').click()
  await details.getByRole('button', { name: 'Remove from this page' }).click()
  await expect(cards(page)).toHaveCount(all - 1)
  // The project still has it, so the Add list brings it back as it was.
  await addButton(page).click()
  await page.getByTestId('add-list').getByRole('combobox').fill('message broker')
  await catalogLoaded(page.getByTestId('add-list'))
  await page.getByRole('option', { name: /^Message Broker.*Service Bus/ }).click()
  await expect(cards(page)).toHaveCount(all)
  const { doc } = await exported(page)
  expect(doc.design.delivery.services).toHaveLength(6)
})

test('hostile text in names, notes, sizes and labels stays text, on the page and in the exports', async ({ page }) => {
  const hostile = '<img src=x onerror="window.pwned=1">'
  await page.addInitScript(() => {
    (window as unknown as { pwned?: number }).pwned = undefined
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  const doc = read('cloud-azure')
  doc.design.delivery.services[0].name = hostile
  doc.design.delivery.services[0].notes = hostile
  doc.design.delivery.connections[0].label = hostile
  await importDocument(page, doc)
  await openPage(page, 'Cloud')
  await expect(cards(page).filter({ hasText: hostile })).toHaveCount(1)
  await showView(page, 'Outline')
  await expect(page.locator('#main')).toContainText(hostile)
  await expect(page.locator('#main img[src="x"]')).toHaveCount(0)
  expect(await page.evaluate(() => (window as unknown as { pwned?: number }).pwned)).toBeUndefined()
})

test('the welcome steps aside while the first service is placed, so it can go where the welcome was', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await startCloud(page)
  await place(page, 'secrets manager', { at: await centre(page.getByTestId('canvas-empty').getByRole('link', { name: 'Start from a template' })) })
  await expect(cards(page)).toHaveCount(1)
})

test('touch: a tap places a service and a finger connects two', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const page = await context.newPage()
  await page.goto('/app/sketch')
  for (const [text, y] of [['aws secrets', 220], ['fargate', 420]] as const) {
    const count = await cards(page).count()
    await addButton(page).tap()
    const list = page.getByTestId('add-list')
    await list.getByRole('combobox').fill(text)
    await catalogLoaded(list)
    // Rows keep their own height and never overlap.
    await expect(list.getByRole('option').first()).toBeVisible()
    await expect(list.getByRole('option').first()).toContainText('A', { timeout: 60_000 })
    const rows = await list.getByRole('option').evaluateAll(all => all.map(el => el.getBoundingClientRect().toJSON() as DOMRect))
    rows.slice(1).forEach((row, i) => expect(row.top).toBeGreaterThanOrEqual(rows[i]!.bottom))
    await list.getByRole('option').first().tap()
    await expect(list).toBeHidden()
    await page.touchscreen.tap(195, y)
    await expect(cards(page)).toHaveCount(count + 1)
  }
  await page.getByRole('button', { name: 'Draw', exact: true }).tap()
  await page.getByRole('menuitem', { name: /^Arrow/ }).tap()
  await drag(page, await centre(card(page, 'Amazon ECS on Fargate')), await centre(card(page, 'AWS Secrets Manager')))
  await expect(edges(page)).toHaveCount(1)
  await context.close()
})

// The most services and connections a design can hold, on one page.
test('100 services and 300 connections pan at 50 fps', { tag: '@performance' }, async ({ page, browserName }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  const doc = read('cloud-azure')
  const services = Array.from({ length: 100 }, (_, i) => ({ id: `s${i}`, mappingId: 'azure-container-apps', decision: { status: 'confirmed', source: 'user' }, nodeIds: [], environments: [] }))
  doc.design.delivery.services = services
  doc.design.delivery.connections = [1, 10, 11].flatMap(step => services.map((s, i) => ({ id: `c${step}-${i}`, from: s.id, to: `s${(i + step) % 100}` })))
  const cloudPage = doc.pages.find((p: { name: string }) => p.name === 'Cloud')
  cloudPage.layout.services = services.map((s, i) => ({ serviceId: s.id, x: (i % 10) * 320, y: Math.floor(i / 10) * 160 }))
  cloudPage.layout.groups = []
  doc.groups = []
  await importDocument(page, doc)
  await openPage(page, 'Cloud')
  await expect(edges(page)).toHaveCount(300)
  await settleToasts(page)
  await page.keyboard.down('Space')
  await page.mouse.move(800, 450)
  await page.mouse.down()
  const counting = page.evaluate(() => new Promise<number>((resolve) => {
    let frames = 0
    const start = performance.now()
    const tick = (now: number) => {
      frames++
      if (now - start >= 1500) resolve(frames / ((now - start) / 1000))
      else requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }))
  let measured = false
  void counting.then(() => {
    measured = true
  })
  for (let i = 0; !measured; i++) await page.mouse.move(800 + Math.sin(i / 10) * 200, 450 + Math.cos(i / 10) * 100)
  await page.mouse.up()
  const fps = await counting
  test.info().annotations.push({ type: 'fps', description: `${fps.toFixed(1)} fps` })
  // Other CI browsers draw without a GPU, so only Chromium holds the budget there.
  if (!process.env.CI || browserName === 'chromium') expect(fps).toBeGreaterThanOrEqual(50)
})

for (const width of [1440, 850, 320]) {
  test(`at ${width} px the page, its list, its panels and its outline fit and are accessible`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 })
    await importDocument(page, read('cloud-azure'))
    await openPage(page, 'Cloud')
    await fitCanvas(page)
    await expect(cards(page)).toHaveCount(9)
    await settleToasts(page)
    await page.screenshot({ path: info.outputPath(`cloud-${width}.png`), animations: 'disabled' })
    await expectAccessible(page)
    await addButton(page).click()
    await expect(page.getByTestId('add-list').getByRole('option').first()).toBeVisible()
    await page.screenshot({ path: info.outputPath(`cloud-picker-${width}.png`), animations: 'disabled' })
    await expectAccessible(page)
    await page.keyboard.press('Escape')
    await cards(page).filter({ hasText: 'Notification API' }).click()
    const details = await openSidebar(page, 'Details')
    await expect(details.getByText('Runs these components')).toBeVisible()
    await page.screenshot({ path: info.outputPath(`cloud-details-${width}.png`), animations: 'disabled' })
    await expectAccessible(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.keyboard.press('Escape')
    if (width > 850) await page.getByRole('button', { name: 'Sidebar', exact: true }).click()
    await showView(page, 'Outline')
    await expect(page.getByRole('heading', { name: 'Outline' })).toBeVisible()
    await page.screenshot({ path: info.outputPath(`cloud-outline-${width}.png`), animations: 'disabled' })
    await expectAccessible(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  })
}
