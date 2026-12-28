import { readFileSync } from 'node:fs'
import { expect, test, type Page } from './test'
import { settled } from './helpers'

// Offline use after the first visit, served by the service worker against the static build.

/** Waits until the service worker has installed (precache complete) and controls the page. */
async function waitForServiceWorker(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (navigator.serviceWorker.controller) return
    await new Promise<void>(resolve => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }))
  })
}

async function openTemplate(page: Page, name: string): Promise<void> {
  await page.goto('/templates')
  await page.getByRole('article', { name }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}

test('the site works offline after one visit, including the engine', async ({ page, context }) => {
  const foreign: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (['http:', 'https:'].includes(url.protocol) && url.origin !== 'http://localhost:4173') foreign.push(request.url())
  })
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('/')
  await waitForServiceWorker(page)
  // Opening a project starts the engine, whose runtime files the worker caches on first use.
  await openTemplate(page, 'Digital Wallet')
  await page.getByRole('button', { name: /^(Architecture|Cloud|Pipeline) review/ }).click()
  await expect(page.getByText(/No issues found|\d+ errors?, \d+ warnings?/)).toBeVisible({ timeout: 30_000 })
  const projectUrl = page.url()

  await context.setOffline(true)

  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Digital Wallet' })).toBeVisible()
  await page.getByRole('button', { name: /^(Architecture|Cloud|Pipeline) review/ }).click()
  await expect(page.getByText(/No issues found|\d+ errors?, \d+ warnings?/)).toBeVisible({ timeout: 30_000 })

  // A plan and a change plan are made from what the browser already has.
  await page.getByTestId('generate-plan').click()
  const plan = page.getByRole('dialog', { name: /^Generate \w+ plan$/ })
  await plan.getByRole('button', { name: 'Generate ZIP' }).click()
  await expect(plan.getByTestId('plan-remembered')).toHaveText(/This design is remembered/, { timeout: 30_000 })
  await plan.getByRole('radio', { name: 'Only what changed' }).check()
  await expect(plan.getByTestId('plan-changes')).toContainText('There is nothing to plan.')
  await page.keyboard.press('Escape')
  await expect(plan).toBeHidden()
  await page.getByTestId('project-name').click()
  await page.getByTestId('project-name-input').fill('Offline Wallet')
  await page.keyboard.press('Enter')
  await page.getByTestId('generate-plan').click()
  await plan.getByRole('radio', { name: 'Only what changed' }).check()
  await expect(plan.getByTestId('plan-file-name')).toHaveText('offline-wallet-change-plan.zip')
  const zip = page.waitForEvent('download')
  await plan.getByRole('button', { name: 'Generate ZIP' }).click()
  expect(readFileSync((await (await zip).path())!).subarray(0, 2).toString()).toBe('PK')
  await page.keyboard.press('Escape')

  await page.getByRole('navigation', { name: /Mode|Project views/ }).getByRole('link', { name: 'Simulate' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Offline Wallet · Simulation' })).toBeVisible()
  const runButton = page.getByRole('button', { name: 'Run simulation' }).first()
  await expect(runButton).toBeEnabled({ timeout: 30_000 })
  await runButton.click()
  await expect(page.getByTestId('run-status')).toContainText('Simulation completed', { timeout: 60_000 })

  for (const [path, heading] of [['/', /Map it before/], ['/docs/glossary', 'Glossary'], ['/app', 'Projects'], ['/app/settings', 'Settings']] as const) {
    await page.goto(path)
    await settled(page)
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
  }
  await page.goto(projectUrl)
  await expect(page.getByRole('heading', { level: 1, name: 'Offline Wallet' })).toBeVisible()
  expect(foreign).toEqual([])
})

test('an unknown path offline shows the not-found page', async ({ page, context }) => {
  await page.goto('/docs')
  await waitForServiceWorker(page)
  await context.setOffline(true)
  await page.goto('/no-such-page')
  await expect(page.getByText(/not found/i).first()).toBeVisible()
})

test('the worker is served without caching and precaches no engine or host files', async ({ request }) => {
  const response = await request.get('/sw.js')
  expect(response.headers()['cache-control']).toBe('no-cache')
  const source = await response.text()
  const precache = JSON.parse(/const PRECACHE = (\[.*\])/.exec(source)![1]!) as string[]
  expect(precache).toContain('/index.html')
  expect(precache).toContain('/200.html')
  expect(precache).toContain('/manifest.webmanifest')
  // Of the engine, only its loader is precached; the runtime is cached when a project first opens.
  expect(precache.filter(path => path.startsWith('/_framework/'))).toEqual(['/_framework/dotnet.js'])
  expect(precache.filter(path => /\.(br|gz)$/.test(path) || path === '/staticwebapp.config.json')).toEqual([])
  const manifest = await request.get('/manifest.webmanifest')
  expect(manifest.headers()['content-type']).toContain('application/manifest+json')
  expect(await manifest.json()).toMatchObject({ name: 'Cascade', start_url: '/app/' })
})
