import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { expect, test, type Page } from '@playwright/test'

// Isolate foreground startup from the service worker's background offline installation.
test.use({ serviceWorkers: 'block' })

async function measureColdRoute(page: Page, path: string, heading: string | RegExp, interact: boolean | (() => Promise<void>) = false) {
  const scripts = new Set<string>()
  // Routing disables the browser HTTP cache, including after seeding an IndexedDB project.
  await page.route('**/*', route => route.continue())
  page.on('request', (request) => {
    const { pathname } = new URL(request.url())
    if (pathname.startsWith('/_nuxt/') && pathname.endsWith('.js')) scripts.add(pathname)
  })
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
  if (typeof interact === 'function') await interact()
  else if (interact) {
    await page.getByRole('button', { name: /^(Architecture|Cloud|Pipeline) review/ }).click()
    await expect(page.getByRole('region', { name: 'Issues', exact: true }).getByText('No issues found')).toBeVisible()
  }
  await page.waitForLoadState('networkidle')
  expect(scripts.size).toBeGreaterThan(0)
  let bytes = 0
  for (const file of scripts) {
    bytes += gzipSync(readFileSync(new URL('../../.output/public' + file, import.meta.url))).length
  }
  test.info().annotations.push({ type: 'gzip bytes', description: String(bytes) })
  return bytes
}

test('cold landing fits the production JavaScript budget', async ({ page }) => {
  // Measured with the example diagram live and after its first drag, so loading the example's
  // code later than the page cannot move it out of the measurement.
  const bytes = await measureColdRoute(page, '/', /Map it before/, async () => {
    await page.locator('[data-demo-ready]').waitFor()
    const node = page.locator('[data-node-id="n-gateway"]')
    const box = (await node.boundingBox())!
    await page.mouse.move(box.x + 20, box.y + 20)
    await page.mouse.down()
    await page.mouse.move(box.x + 80, box.y + 60, { steps: 4 })
    await page.mouse.up()
    await expect(node).not.toHaveCSS('left', '0px')
  })
  expect(bytes).toBeLessThanOrEqual(150_000)
})

// The Design route may use 425,000 gzip bytes. The test holds it to 415,000, so at least 10 KB stays
// free for the next feature; a change that needs more has to load something else on demand first.
// The route loads document validation, the page tabs and the drawing tools; the inspector and the other
// panels, dialogs, shapes and notes, the component picker and the PNG rasterizer load on first use and
// are not counted, except Design review, which the measurement opens.
test('opening a saved Design project fits the production JavaScript budget', async ({ page, context }) => {
  await page.goto('/templates')
  const name = 'Digital Wallet'
  await page.getByRole('article', { name }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  const path = new URL(page.url()).pathname
  await page.close()
  expect(await measureColdRoute(await context.newPage(), path, name, true)).toBeLessThanOrEqual(415_000)
})

// The library pages draw every mini-diagram as one static SVG once it scrolls into view, never as
// a live canvas. Their limits are the sizes measured when the rows were introduced (151,058 and
// 219,850 gzip bytes) with about 6 % headroom; the project list also loads the browser-storage
// and workspace code.
test('cold template gallery fits the production JavaScript budget', async ({ page }) => {
  const bytes = await measureColdRoute(page, '/templates', 'Templates', async () => {
    await expect(page.getByTestId('architecture-preview').first()).toBeVisible()
  })
  expect(bytes).toBeLessThanOrEqual(160_000)
})

test('the populated project list fits the production JavaScript budget', async ({ page, context }) => {
  await page.goto('/templates')
  await page.getByRole('article', { name: 'Digital Wallet' }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Digital Wallet' })).toBeVisible()
  await page.close()
  const list = await context.newPage()
  const bytes = await measureColdRoute(list, '/app', 'Projects', async () => {
    await expect(list.getByRole('list', { name: 'Projects' }).getByTestId('architecture-preview')).toBeVisible()
  })
  expect(bytes).toBeLessThanOrEqual(235_000)
})
