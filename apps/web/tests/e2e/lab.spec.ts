import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from './test'
import { expectFocusKeepsCanvasInPlace } from './helpers'

// Simulation Lab flows against the static build, with the real engine in its worker.
//
// Reference fingerprints come from the native host running the same engine code:
//   dotnet run --project engine/src/Cascade.Cli -- simulate packages/model/examples/<name>.cascade.json --scenario <id>
// Equality in every browser proves the WebAssembly runs reproduce native results event for event.
const NATIVE = {
  ecommerceSteady: '5ffad31ec71620eb',
  ecommerceOutage: '9bf2b5476ea71e0e',
  flashSaleOpens: '566e999b94a6f051',
}

const settings = (page: Page) => page.getByRole('complementary', { name: 'Simulation settings' })
/** The run island at the top centre: Run or Stop, and the button that opens the settings. */
const runIsland = (page: Page) => page.getByRole('toolbar', { name: 'Run' })
const sidebar = (page: Page) => page.getByRole('complementary', { name: 'Results and events' })
const events = sidebar

/** Opens the scenario settings panel from the run island, if it is closed. */
async function openSettings(page: Page): Promise<void> {
  const button = runIsland(page).getByRole('button', { name: /simulation settings$/ })
  if (await button.getAttribute('aria-expanded') !== 'true') await button.click()
  await expect(settings(page)).toBeVisible()
}

/** Shows a tab of the results sidebar, opening the sidebar if it is closed. */
async function showTab(page: Page, tab: 'Results' | 'Events and replay'): Promise<void> {
  const toggle = page.getByRole('button', { name: 'Results and events', exact: true })
  if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click()
  await sidebar(page).getByRole('tab', { name: tab }).click()
}
const clock = (page: Page) => page.getByTestId('lab-clock')
const transport = (page: Page, name: string) => page.getByRole('toolbar', { name: 'Playback' }).getByRole('button', { name, exact: true })

function forbidThirdPartyRequests(page: Page): string[] {
  const foreign: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (!['http:', 'https:'].includes(url.protocol)) return
    if (url.origin !== 'http://localhost:4173') foreign.push(request.url())
  })
  return foreign
}

async function openLab(page: Page, template: string): Promise<void> {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('/templates')
  await page.getByRole('article', { name: template }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page).toHaveURL(/\/design$/)
  await page.getByRole('navigation', { name: 'Mode' }).getByRole('link', { name: 'Simulate' }).click()
  await expect(page).toHaveURL(/\/simulate$/)
  await expect(page.getByRole('heading', { level: 1, name: `${template} · Simulation` })).toBeVisible()
  await expect(runIsland(page).getByRole('button', { name: 'Run simulation' })).toBeEnabled({ timeout: 30_000 })
}

async function choose(page: Page, label: string, option: string): Promise<void> {
  if (label === 'Active scenario') await openSettings(page)
  if (label === 'Event type') await showTab(page, 'Events and replay')
  await page.getByRole('combobox', { name: label }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

async function run(page: Page): Promise<void> {
  await runIsland(page).getByRole('button', { name: 'Run simulation' }).click()
}

async function seekTo(page: Page, seconds: number): Promise<void> {
  const timeline = page.getByRole('slider', { name: 'Timeline' })
  await timeline.focus()
  await timeline.press('Home')
  for (let i = 0; i < Math.floor(seconds / 10); i++) await timeline.press('PageUp')
  for (let i = 0; i < seconds % 10; i++) await timeline.press('ArrowRight')
}

const clockMs = async (page: Page) => {
  const [minutes, rest] = (await clock(page).textContent())!.split(':')
  return Number(minutes) * 60_000 + Number(rest) * 1000
}

test('the payment provider outage reproduces the native run: retries, breaker opens, recovery', async ({ page }) => {
  const foreign = forbidThirdPartyRequests(page)
  await openLab(page, 'E-commerce Platform')
  await choose(page, 'Active scenario', 'Payment provider outage')
  await choose(page, 'Playback speed', '50×')
  await run(page)

  await expect(page.getByTestId('run-fingerprint')).toHaveText(NATIVE.ecommerceOutage, { timeout: 90_000 })
  await expect(page.getByTestId('run-status')).toContainText('Simulation completed')
  await expect(page.getByTestId('run-status')).toContainText('dead-lettered')
  await expect(clock(page)).toHaveText('02:00.000')

  // The plain-language summary repeats the engine's totals, and labels the declared fault as modeled.
  const [, sent, failed] = /([\d,]+) sent · ([\d,]+) failed/.exec(await page.getByTestId('run-status').innerText())!
  // A finished run opens the sidebar at Results.
  await expect(sidebar(page).getByRole('tab', { name: 'Results' })).toHaveAttribute('aria-selected', 'true')
  const summary = page.getByTestId('run-summary')
  await expect(summary.getByRole('listitem')).toHaveCount(6)
  await expect(summary).toContainText(`${failed} of ${sent} requests failed`)
  await expect(summary).toContainText('Payment Provider was configured to fail 60% of the time from 30 s to 75 s (modeled).')
  await expect(summary).toContainText(/circuit breakers opened \d+ times? and refused [\d,]+ calls?\./)

  // During the outage the payment service's breaker on its provider connection is open.
  await seekTo(page, 50)
  await expect(clock(page)).toHaveText('00:50.000')
  await expect(page.locator('.vue-flow__edge[aria-label*="circuit breaker open"]')).toHaveCount(1)
  await expect(page.getByRole('group', { name: /^Payment Service, (Failing|Breaker open)/ })).toBeVisible()

  // After the fault ends and a probe succeeds, it is closed again.
  await seekTo(page, 110)
  await expect(page.locator('.vue-flow__edge[aria-label*="circuit breaker"]')).toHaveCount(0)

  // The fault's start and end are in the event log.
  await choose(page, 'Event type', 'Faults')
  const log = events(page).getByRole('region', { name: 'Event log' })
  await expect(log.getByRole('row').filter({ hasText: 'Fault started: error rate' })).toBeVisible()
  await expect(log.getByRole('row').filter({ hasText: 'Fault ended: error rate' })).toBeVisible()
  await choose(page, 'Event type', 'Retries and breakers')
  await seekTo(page, 38)
  await expect(log.getByRole('row').filter({ hasText: 'Retry scheduled' }).first()).toBeVisible()

  expect(foreign).toEqual([])
})

test('pause freezes the virtual clock, play resumes it, and stop cancels a long run', { tag: '@performance' }, async ({ page }) => {
  const foreign = forbidThirdPartyRequests(page)
  await openLab(page, 'E-commerce Platform')
  await openSettings(page)
  const duration = settings(page).getByRole('spinbutton', { name: 'Duration' })
  await duration.fill('3600')
  await duration.press('Enter')
  await expect(page.getByText('/ 60:00.000')).toBeVisible()
  await run(page)

  await expect.poll(() => clockMs(page)).toBeGreaterThan(300)
  await transport(page, 'Pause').click()
  const paused = await clockMs(page)
  await page.waitForTimeout(800)
  expect(await clockMs(page)).toBe(paused)

  await transport(page, 'Play').click()
  await expect.poll(() => clockMs(page)).toBeGreaterThan(paused + 200)

  const stoppedAt = Date.now()
  await runIsland(page).getByRole('button', { name: 'Stop simulation' }).click()
  await expect(page.getByTestId('run-status')).toContainText('Simulation stopped')
  expect(Date.now() - stoppedAt).toBeLessThan(2500)
  await expect(runIsland(page).getByRole('button', { name: 'Run simulation' })).toBeEnabled()
  expect(foreign).toEqual([])
})

// Running flow animations on the canvas edges. Scoped styles suffix the keyframes name, so it is
// matched by prefix.
const flowAnimations = (page: Page) => page.evaluate(() => document.getAnimations()
  .filter(a => a.playState === 'running' && (a as CSSAnimation).animationName?.startsWith('lab-flow')).length)

async function startLongRun(page: Page): Promise<void> {
  await openSettings(page)
  const duration = settings(page).getByRole('spinbutton', { name: 'Duration' })
  await duration.fill('3600')
  await duration.press('Enter')
  await run(page)
  await expect.poll(() => clockMs(page)).toBeGreaterThan(300)
}

test('the flow animates only while a run plays', async ({ page }) => {
  await openLab(page, 'E-commerce Platform')
  expect(await flowAnimations(page)).toBe(0)

  await startLongRun(page)
  await expect.poll(() => flowAnimations(page)).toBeGreaterThan(0)

  await transport(page, 'Pause').click()
  await expect.poll(() => flowAnimations(page)).toBe(0)
  await runIsland(page).getByRole('button', { name: 'Stop simulation' }).click()
  await expect(page.getByTestId('run-status')).toContainText('Simulation stopped')
  expect(await flowAnimations(page)).toBe(0)
})

test('no flow animation runs during playback under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openLab(page, 'E-commerce Platform')
  await startLongRun(page)
  // Sampled over a second of playback while events stream in.
  for (let i = 0; i < 5; i++) {
    expect(await flowAnimations(page)).toBe(0)
    await page.waitForTimeout(200)
  }
  await expect.poll(() => clockMs(page)).toBeGreaterThan(500)
  await runIsland(page).getByRole('button', { name: 'Stop simulation' }).click()
})

test('replaying a run reproduces it, and saved runs keep their metrics', async ({ page }) => {
  await openLab(page, 'E-commerce Platform')
  await choose(page, 'Playback speed', '50×')
  await run(page)
  await expect(page.getByTestId('run-fingerprint')).toHaveText(NATIVE.ecommerceSteady, { timeout: 60_000 })
  const firstRun = await page.getByTestId('run-id').textContent()

  await showTab(page, 'Events and replay')
  await events(page).getByRole('button', { name: 'Replay simulation' }).click()
  await expect(page.getByTestId('replay-verdict')).toContainText('Identical to the original run', { timeout: 60_000 })
  await expect(page.getByTestId('run-id')).not.toHaveText(firstRun!)

  const saved = events(page).getByRole('list', { name: 'Saved runs' })
  await expect(saved.getByRole('listitem')).toHaveCount(2)
  await saved.getByRole('button', { name: /^Open saved run Steady load/ }).last().click()
  await expect(page.getByTestId('run-status')).toContainText('Showing a saved run')
  await expect(page.getByTestId('run-id')).toHaveText(firstRun!)
  await expect(events(page).getByText('Saved runs keep their metrics, not their events.')).toBeVisible()
  await showTab(page, 'Results')
  await expect(page.getByTestId('run-summary').getByRole('listitem').nth(2)).toBeVisible()
  await expect(page.getByTestId('run-summary')).toContainText('The scenario Steady load ran with seed')
  await expect(page.getByRole('region', { name: 'Throughput' }).getByRole('img')).toBeVisible()
})

test('a run of over a million events completes within the limits and matches native', { tag: '@performance' }, async ({ page }) => {
  await openLab(page, 'Flash Sale')
  await choose(page, 'Active scenario', 'Sale opens')
  const started = Date.now()
  await run(page)
  await expect(page.getByTestId('run-fingerprint')).toHaveText(NATIVE.flashSaleOpens, { timeout: 120_000 })
  expect(Date.now() - started).toBeLessThan(60_000)
  await expect(page.getByTestId('run-status')).toContainText('Simulation completed')
})

test('the Simulation Lab has no WCAG 2.2 AA violations', async ({ page }) => {
  await openLab(page, 'Digital Wallet')
  await choose(page, 'Playback speed', '50×')
  await run(page)
  await expect(page.getByTestId('run-fingerprint')).toHaveText(/^[0-9a-f]{16}$/, { timeout: 60_000 })
  // With the run summary and the expanded failure-reason legend on screen.
  await expect(page.getByTestId('run-summary')).toBeVisible()
  await showTab(page, 'Events and replay')
  await events(page).getByRole('button', { name: 'What the failure reasons mean' }).click()
  await expect(events(page).getByRole('region', { name: 'Failure reasons' })).toContainText('No answer arrived within the timeout.')
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([])
})

test('the zoom buttons reach the level they show, one whole step at a time', async ({ page }) => {
  await page.goto('/templates')
  await page.getByRole('article', { name: 'Digital Wallet' }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page).toHaveURL(/\/design$/)
  await page.goto(page.url().replace(/design$/, 'simulate'))
  const level = page.getByRole('button', { name: /^Zoom \d+%/ })
  const scale = () => page.locator('.vue-flow__viewport').evaluate(pane => Math.round(new DOMMatrix(getComputedStyle(pane).transform).a * 100))
  await level.click()
  await expect(level).toHaveText('100%')
  await expect.poll(scale).toBe(100)
  for (const [button, percent] of [['Zoom out', 90], ['Zoom out', 80], ['Zoom in', 90]] as const) {
    await page.getByRole('button', { name: button, exact: true }).click()
    await expect.poll(scale).toBe(percent)
    await expect(level).toHaveText(`${percent}%`)
  }
})

for (const zoomSteps of [4, 8] as const) {
  test(`focus on a component outside the view leaves the simulation canvas unscrolled, ${zoomSteps} zoom steps in`, async ({ page }) => {
    await page.goto('/templates')
    await page.getByRole('article', { name: 'Digital Wallet' }).getByRole('button', { name: 'Open as copy' }).click()
    await expect(page).toHaveURL(/\/design$/)
    await page.goto(page.url().replace(/design$/, 'simulate'))
    const component = (name: string) => page.locator('.vue-flow__node-arch', { hasText: name })
    await expect(component('Statements DB')).toBeVisible()
    await expectFocusKeepsCanvasInPlace(page, component('Statement Worker'), component('Statements DB'), zoomSteps)
  })
}
