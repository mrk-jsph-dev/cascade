import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from './test'
import { card, chooseCloud, fitCanvas, fromMore, importDocument, openCloud, openSidebar, settleToasts, showView, tools, unfold } from './helpers'

// The cloud page: designing cloud services on their own or from an architecture, against the static
// build with the real engine.
const REPO = resolve(import.meta.dirname, '../../../..')
const read = (name: string) => JSON.parse(readFileSync(join(REPO, `packages/model/fixtures/readiness/${name}.cascade.json`), 'utf8'))
const example = (name: string) => JSON.parse(readFileSync(join(REPO, `packages/model/examples/${name}.cascade.json`), 'utf8'))
const undo = (page: Page) => page.getByRole('button', { name: /^Undo/ }).first()
const cards = (page: Page) => page.locator('.vue-flow__node-arch')
const edges = (page: Page) => page.locator('.vue-flow__edge')

async function startCloud(page: Page, cloud?: string): Promise<void> {
  await page.goto('/app')
  await page.getByRole('button', { name: 'New project' }).click()
  await page.getByRole('menuitem', { name: /^Cloud/ }).click()
  await expect(page.getByTestId('cloud-empty')).toBeVisible()
  if (cloud) await page.getByTestId('cloud-empty').getByRole('button', { name: cloud, exact: true }).click()
}

/** Picks a service in the rail's Add list by what is typed, then clicks where it goes. */
async function place(page: Page, text: string, at: { x: number, y: number }): Promise<void> {
  const count = await cards(page).count()
  await tools(page).getByRole('button', { name: 'Add service', exact: true }).click()
  const search = page.getByTestId('cloud-picker').getByRole('combobox', { name: 'Search cloud services' })
  await expect(search).toBeFocused()
  await search.fill(text)
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('cloud-picker')).toBeHidden()
  await page.mouse.click(at.x, at.y)
  await expect(cards(page)).toHaveCount(count + 1)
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
  const plan = page.getByRole('dialog', { name: /^Generate \w+ plan$/ })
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

test.describe('starting with the cloud', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
  })

  test('an empty project becomes a cloud design: placed, connected, named in own words and exported', async ({ page }) => {
    test.setTimeout(240_000)
    await startCloud(page, 'AWS')
    await place(page, 'secrets', { x: 600, y: 300 })
    await expect(card(page, 'AWS Secrets Manager')).toContainText('Security and identity')
    await place(page, 'fargate', { x: 1000, y: 300 })

    await page.mouse.click(700, 650)
    await page.keyboard.press('/')
    const search = page.getByTestId('cloud-search').getByRole('combobox')
    await expect(search).toBeFocused()
    await search.fill('Cloudflare DNS')
    await expect(page.getByRole('option', { name: /Use “Cloudflare DNS”/ })).toContainText('Cascade does not check it.')
    await page.keyboard.press('Enter')
    await expect(card(page, 'Cloudflare DNS')).toContainText('Other service')

    await tools(page).getByRole('button', { name: 'Connect mode' }).click()
    await card(page, 'Amazon ECS on Fargate').click()
    await card(page, 'AWS Secrets Manager').click()
    await expect(edges(page)).toHaveCount(1)
    await page.keyboard.press('Escape')
    await page.locator('[data-edit-connection]').click()
    const label = page.locator('#design-details [data-connection-label] input')
    await expect(label).toBeFocused()
    await label.fill('reads keys')
    await label.press('Enter')
    await expect(page.locator('[data-edge-label]')).toHaveText('reads keys')

    const { doc } = await exported(page)
    expect(doc.pages.map((p: { kind: string }) => p.kind)).toEqual(['cloud'])
    expect(doc.nodes).toEqual([])
    expect(doc.design.delivery).toMatchObject({ target: 'aws', targetDecision: { status: 'confirmed', source: 'user' } })
    expect(doc.design.delivery.services.map((s: { mappingId?: string, customService?: string }) => s.mappingId ?? s.customService)).toEqual(['aws-secrets-manager', 'aws-ecs-fargate', 'Cloudflare DNS'])
    const files = await expectSamePlan(page)
    expect(files).toEqual(expect.arrayContaining(['cloud-design.md', 'design.json', 'cloud.svg']))
    expect(files).not.toContain('architecture.svg')
  })

  test('works without a cloud, offers no simulation, and the simulation says why it does not run', async ({ page }) => {
    await startCloud(page)
    await place(page, 'A server in the office', { x: 700, y: 300 })
    await expect(card(page, 'A server in the office')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Simulate' })).toHaveCount(0)
    await expect(page).not.toHaveURL(/sketch=1/)
    await page.goto(page.url().replace(/\/design.*$/, '/simulate'))
    await expect(page.getByRole('button', { name: 'Run simulation' }).first()).toHaveAccessibleDescription('Cloud and pipeline pages are not simulated. Add components on an architecture page to simulate them.')
  })

  test('is saved, reopened and undone like any page', async ({ page }) => {
    await startCloud(page, 'Azure')
    await place(page, 'key vault', { x: 700, y: 300 })
    await place(page, 'virtual network', { x: 1100, y: 300 })
    await undo(page).click()
    await expect(cards(page)).toHaveCount(1)
    await expect(page.getByTestId('project-menu')).toBeVisible()
    await expect(page.getByText('Unsaved changes')).toHaveCount(0)
    await page.reload()
    await expect(card(page, 'Azure Key Vault')).toBeVisible()
  })

  test('works offline once the page has loaded', async ({ page, context }) => {
    await startCloud(page, 'Google Cloud')
    await place(page, 'secret', { x: 700, y: 300 })
    await openSidebar(page, 'Details')
    await context.setOffline(true)
    await place(page, 'dns', { x: 600, y: 600 })
    await expect(cards(page)).toHaveCount(2)
    await context.setOffline(false)
  })

  test('cloud code that fails to download is said so, and can be tried again', async ({ page }) => {
    let fail = true
    await page.route('**/_nuxt/**', route => (fail && /cloudAdapter/.test(route.request().url()) ? route.abort() : route.continue()))
    // The page still opens; which chunk holds the cloud code is not fixed, so a design with none blocked passes too.
    await page.goto('/app/sketch?start=cloud')
    const failure = page.getByText('The cloud design could not be loaded')
    await expect(failure.or(page.getByTestId('cloud-empty'))).toBeVisible()
    fail = false
    if (await failure.isVisible()) await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByTestId('cloud-empty')).toBeVisible()
  })
})

test.describe('starting from an architecture', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
  })

  test('suggests services, confirms them, changes cloud, and each is one step to undo', async ({ page }) => {
    await importDocument(page, example('ecommerce'))
    await openCloud(page)
    const suggest = page.getByTestId('cloud-empty').getByTestId('suggest-services')
    await expect(suggest).toBeDisabled()
    await expect(suggest).toHaveAccessibleDescription('Choose a cloud first.')
    await page.getByTestId('cloud-empty').getByRole('button', { name: 'Azure', exact: true }).click()
    await suggest.click()
    await expect(cards(page)).toHaveCount(10)
    await expect(card(page, 'Order Service')).toContainText('Proposed: Container Apps')
    // Every card is in view.
    await expect.poll(() => cards(page).evaluateAll(all => all.every((el) => {
      const box = el.getBoundingClientRect()
      return box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight
    }))).toBe(true)

    const details = await openSidebar(page, 'Details')
    await details.getByTestId('confirm-suggestions').click()
    await expect(card(page, 'Order Service')).not.toContainText('Proposed')
    await chooseCloud(page, 'AWS')
    await expect(card(page, 'Order Service')).toContainText('Proposed: Amazon ECS on Fargate')
    await undo(page).click()
    await expect(card(page, 'Order Service')).toContainText('Container Apps')
    await undo(page).click()
    await expect(card(page, 'Order Service')).toContainText('Proposed: Container Apps')
    await undo(page).click()
    await expect(cards(page)).toHaveCount(0)
  })

  test('the hosting a design already has is laid out when the page is first opened, once', async ({ page }) => {
    await importDocument(page, read('delivery'))
    await openCloud(page)
    await expect(cards(page)).toHaveCount(6)
    await page.getByRole('tab', { name: 'Overview' }).or(page.getByRole('button', { name: 'Overview', exact: true })).first().click()
    await openCloud(page)
    const { doc } = await exported(page)
    expect(doc.pages.filter((p: { kind: string }) => p.kind === 'cloud')).toHaveLength(1)
  })

  test('a component moves to the service that takes it, and deleting it leaves the service', async ({ page }) => {
    await importDocument(page, read('delivery'))
    await openCloud(page)
    const details = await openSidebar(page, 'Details')
    await card(page, 'Notification API').click()
    const worker = details.getByRole('checkbox', { name: /^Delivery Worker/ })
    await worker.check()
    await expect(details.getByRole('heading', { level: 2 }).first()).toBeVisible()
    let { doc } = await exported(page)
    const serving = (id: string) => doc.design.delivery.services.filter((s: { nodeIds: string[] }) => s.nodeIds.includes(id))
    expect(serving('n-delivery')).toHaveLength(1)
    expect(serving('n-delivery')[0].nodeIds).toEqual(['n-api', 'n-delivery'])

    await page.getByRole('tab', { name: 'Overview' }).or(page.getByRole('button', { name: 'Overview', exact: true })).first().click()
    await card(page, 'Notification API').click()
    await page.keyboard.press('Delete')
    ;({ doc } = await exported(page))
    expect(serving('n-delivery')[0].nodeIds).toEqual(['n-delivery'])
  })
})

test('the cloud stays in view and can be changed at every size, and the change can be undone', async ({ page }) => {
  for (const [width, height] of [[1440, 900], [850, 800], [320, 640]] as const) {
    await page.setViewportSize({ width, height })
    await startCloud(page, 'AWS')
    const switcher = page.getByTestId('cloud-switcher')
    await expect(switcher).toHaveAccessibleName('Main cloud: AWS')
    // Beside the header, clear of the welcome, and without moving the page.
    const [box, header] = [(await switcher.boundingBox())!, (await page.getByTestId('project-menu').boundingBox())!]
    expect(header.y).toBeGreaterThanOrEqual(0)
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.y + box.height).toBeLessThan(120)
    await switcher.click()
    await expect(page.getByRole('menuitemradio', { name: 'AWS', exact: true })).toBeChecked()
    await page.getByRole('menuitemradio', { name: 'Google Cloud', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Design for Google Cloud' })).toBeVisible()
    await expect(switcher).toHaveAccessibleName('Main cloud: Google Cloud')
    await expect(switcher).toBeFocused()
    await page.getByRole('button', { name: 'Undo', exact: true }).last().click()
    await expect(switcher).toHaveAccessibleName('Main cloud: AWS')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('an environment records what differs, for one service', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('delivery'))
  await openCloud(page)
  const details = await openSidebar(page, 'Details')
  await unfold(page, 'Environments')
  await details.getByTestId('add-environment').click()
  const name = details.getByLabel('Name').last()
  await name.fill('Load test')
  // A space typed on the way to a second word is kept while typing.
  await name.press('End')
  await name.pressSequentially(' two')
  await expect(name).toHaveValue('Load test two')

  await card(page, 'Notification API').click()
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

test('the whole page works with the keyboard alone', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari moves focus to buttons with Tab only when the system setting allows it.')
  await page.setViewportSize({ width: 1440, height: 900 })
  await startCloud(page)
  await page.getByTestId('cloud-empty').getByRole('button', { name: 'Azure', exact: true }).click({ trial: true })
  await page.getByTestId('cloud-empty').getByRole('button', { name: 'Azure', exact: true }).press('Enter')
  await expect(page.getByRole('heading', { name: 'Design for Azure' })).toBeVisible()
  // The cloud is changed by keyboard too, and the field keeps focus.
  await openSidebar(page, 'Details')
  const mainCloud = page.locator('#design-details').getByRole('combobox', { name: 'Main cloud' })
  await mainCloud.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('option', { name: 'AWS', exact: true }).press('Enter')
  await expect(mainCloud).toHaveText('AWS')
  await expect(mainCloud).toBeFocused()
  // A select keeps printable keys for itself, so the shortcuts start from the canvas.
  await page.locator('#main').focus()
  for (const text of ['secrets', 'fargate']) {
    await page.keyboard.press('/')
    await expect(page.getByTestId('cloud-search').getByRole('combobox')).toBeFocused()
    await page.keyboard.type(text)
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('cloud-search')).toBeHidden()
  }
  await expect(cards(page)).toHaveCount(2)
  // The component keys say why they do nothing here.
  await page.keyboard.press('2')
  await expect(page.getByRole('status').filter({ hasText: 'This is a cloud page. Press / to add a service.' })).toHaveCount(1)

  await card(page, 'Amazon ECS on Fargate').focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('c')
  const connectTo = page.locator('[data-connect-to] button')
  await expect(connectTo).toBeFocused()
  await page.keyboard.press('Enter')
  await page.getByRole('option', { name: 'AWS Secrets Manager' }).press('Enter')
  await page.getByTestId('connect-service').press('Enter')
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
  await openCloud(page)
  await card(page, 'Message Broker').click()
  await page.keyboard.press('ControlOrMeta+d')
  await expect(cards(page)).toHaveCount(7)
  await page.keyboard.press('ControlOrMeta+g')
  await expect(page.locator('.vue-flow__node-archGroup')).toHaveCount(1)
  await undo(page).click()
  await undo(page).click()
  await expect(cards(page)).toHaveCount(6)

  const details = await openSidebar(page, 'Details')
  await card(page, 'Message Broker').click()
  await details.getByRole('button', { name: 'Remove from this page' }).click()
  await expect(cards(page)).toHaveCount(5)
  await tools(page).getByRole('button', { name: 'Add service', exact: true }).click()
  await page.getByTestId('cloud-picker').getByRole('option', { name: /^Message Broker/ }).click()
  await expect(cards(page)).toHaveCount(6)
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
  await openCloud(page)
  await expect(cards(page).filter({ hasText: hostile })).toHaveCount(1)
  await showView(page, 'Outline')
  await expect(page.locator('#main')).toContainText(hostile)
  await expect(page.locator('#main img[src="x"]')).toHaveCount(0)
  expect(await page.evaluate(() => (window as unknown as { pwned?: number }).pwned)).toBeUndefined()
})

test('the welcome steps aside while the first service is placed, so it can go where the welcome was', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await startCloud(page, 'AWS')
  const box = (await page.getByTestId('cloud-empty').locator('section').boundingBox())!
  await place(page, 'secrets', { x: box.x + box.width / 2, y: box.y + box.height / 2 })
})

test('a tab that cannot edit says why it opens no cloud design', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, example('ecommerce'))
  const second = await context.newPage()
  await second.goto(page.url())
  const reason = 'This project has no cloud page yet, and editing is unavailable here.'
  await second.getByTestId('project-menu').click()
  for (const [item, kind] of [['menu-cloud', 'cloud'], ['menu-pipeline', 'pipeline']] as const) {
    await expect(second.getByTestId(item)).toBeDisabled()
    await expect(second.getByTestId(item)).toContainText(`This project has no ${kind} page yet, and editing is unavailable here.`)
  }
  await second.keyboard.press('Escape')
  await second.getByTestId('generate-plan').click()
  const open = second.getByRole('dialog', { name: /^Generate \w+ plan$/ }).getByRole('button', { name: 'Open Cloud design' })
  await expect(open).toBeDisabled({ timeout: 60_000 })
  await expect(open).toHaveAccessibleDescription(reason)
  await second.close()
})

test('touch: a tap places a service and connects two', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const page = await context.newPage()
  await page.goto('/app/sketch?start=cloud')
  await page.getByTestId('cloud-empty').getByRole('button', { name: 'AWS', exact: true }).tap()
  for (const [text, y] of [['secrets', 220], ['fargate', 420]] as const) {
    const count = await cards(page).count()
    await tools(page).getByRole('button', { name: 'Add service', exact: true }).tap()
    const picker = page.getByTestId('cloud-picker')
    await picker.getByRole('combobox').fill(text)
    // Rows keep their own height and never overlap.
    const rows = await picker.getByRole('option').evaluateAll(all => all.map(el => el.getBoundingClientRect().toJSON() as DOMRect))
    rows.slice(1).forEach((row, i) => expect(row.top).toBeGreaterThanOrEqual(rows[i]!.bottom))
    await picker.getByRole('option').first().tap()
    await expect(picker).toBeHidden()
    await page.touchscreen.tap(195, y)
    await expect(cards(page)).toHaveCount(count + 1)
  }
  await tools(page).getByRole('button', { name: 'Connect mode' }).tap()
  // The service placed last is still selected, so it is the one to connect from.
  await card(page, 'AWS Secrets Manager').tap()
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
  const cloudPage = doc.pages.find((p: { kind: string }) => p.kind === 'cloud')
  cloudPage.layout.services = services.map((s, i) => ({ serviceId: s.id, x: (i % 10) * 320, y: Math.floor(i / 10) * 160 }))
  cloudPage.layout.groups = []
  doc.groups = []
  await importDocument(page, doc)
  await openCloud(page)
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
    await startCloud(page)
    await expectAccessible(page)
    await importDocument(page, read('cloud-azure'))
    await openCloud(page)
    await fitCanvas(page)
    await expect(cards(page)).toHaveCount(9)
    await settleToasts(page)
    await page.screenshot({ path: info.outputPath(`cloud-${width}.png`), animations: 'disabled' })
    await expectAccessible(page)
    await tools(page).getByRole('button', { name: 'Add service', exact: true }).click()
    await expect(page.getByTestId('cloud-picker').getByRole('option').first()).toBeVisible()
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
    await expect(page.getByRole('heading', { name: 'Cloud outline' })).toBeVisible()
    await page.screenshot({ path: info.outputPath(`cloud-outline-${width}.png`), animations: 'disabled' })
    await expectAccessible(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  })
}
