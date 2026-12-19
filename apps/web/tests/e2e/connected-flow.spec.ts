import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// Connection legibility, draft handling, clipboard shortcuts and save-failure recovery in the
// Connected Flow design workspace, against the static build.

async function openTemplate(page: Page, name: string): Promise<void> {
  await page.goto('/templates')
  await page.getByRole('article', { name }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}

/** Fails every project write until the page dispatches `allow-project-write`. */
async function failProjectWrites(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const original = IDBObjectStore.prototype.add
    let allow = false
    window.addEventListener('allow-project-write', () => {
      allow = true
    })
    IDBObjectStore.prototype.add = function (...args) {
      if (!allow && this.name === 'documents') throw new DOMException('Test write failure', 'QuotaExceededError')
      return original.apply(this, args)
    }
  })
}

/**
 * Waits until no toast is mid-transition. Sonner fades and slides toasts in over 400 ms, and axe
 * blends colors through ancestor opacity, so a toast sampled mid-fade reports a contrast ratio the
 * settled toast does not have.
 */
async function settleToasts(page: Page): Promise<void> {
  await expect.poll(() => page.locator('[data-sonner-toaster]').evaluate(async (toaster) => {
    const running = toaster.getAnimations({ subtree: true })
    await Promise.all(running.map(animation => animation.finished.catch(() => {})))
    return running.length
  })).toBe(0)
}

test('connection kinds stay distinguishable without selection or color', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openTemplate(page, 'Digital Wallet')
  const canvas = page.locator('.vue-flow')
  await expect(canvas.locator('.vue-flow__edge')).toHaveCount(7)
  await expect(canvas.locator('.vue-flow__edge.selected')).toHaveCount(0)
  await expect(canvas.getByText('Publish', { exact: true })).toBeVisible()
  await expect(canvas.getByText('Consume', { exact: true })).toBeVisible()
  await expect(canvas.getByText('SQL', { exact: true })).toHaveCount(2)
  await expect(canvas.getByText('HTTP', { exact: true })).toHaveCount(3)

  const dash = (kind: string) => canvas.locator(`.vue-flow__edge[aria-label^="${kind} connection"] path.vue-flow__edge-path`)
    .first().evaluate(path => getComputedStyle(path).strokeDasharray)
  expect(await dash('Publish')).not.toBe('none')
  expect(await dash('Consume')).not.toBe('none')
  expect(await dash('HTTP')).toBe('none')
  expect(await dash('SQL')).toBe('none')
})

for (const { width, surface } of [{ width: 1440, surface: 'complementary' }, { width: 850, surface: 'dialog' }] as const) {
  test(`Escape in an inspector field at ${width} px keeps the draft uncommitted`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/app/sketch')
    await page.getByRole('button', { name: width > 1000 ? 'Add component' : 'Quick add component', exact: true }).click()
    await page.getByRole('button', { name: /^Add Service / }).click()
    const node = page.locator('.vue-flow__node-arch')
    await expect(node).toContainText('Service')

    const details = page.getByRole('button', { name: 'Edit details', exact: true })
    await details.click()
    const inspector = page.getByRole(surface, { name: 'Inspector' })
    const name = inspector.getByRole('textbox', { name: 'Name', exact: true })
    await name.fill('Payments')
    await page.keyboard.press('Escape')
    await expect(inspector).toBeHidden()
    await expect(details).toBeFocused()
    await expect(node).not.toContainText('Payments')

    await details.click()
    await expect(name).toHaveValue('Payments')
    await expect(node).not.toContainText('Payments')
    await name.press('Enter')
    await expect(node).toContainText('Payments')
  })
}

test('copy shortcuts leave page text and empty selections to the browser', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await page.getByRole('button', { name: 'Add component', exact: true }).click()
  await page.getByRole('button', { name: /^Add Service / }).click()
  await page.getByRole('button', { name: 'Close panel' }).click()
  // A bubble-phase listener runs after the capture-phase shortcut dispatcher.
  await page.evaluate(() => window.addEventListener('keydown', (event) => {
    if (event.key.toLowerCase() === 'c') document.body.dataset.copyPrevented = String(event.defaultPrevented)
  }))
  const copyPrevented = async () => {
    await page.keyboard.press('ControlOrMeta+c')
    return page.evaluate(() => document.body.dataset.copyPrevented)
  }

  await page.locator('.vue-flow__pane').click({ position: { x: 20, y: 20 } })
  expect(await copyPrevented()).toBe('false')

  await page.locator('.vue-flow__node-arch').click()
  await page.evaluate(() => {
    const heading = document.querySelector('h1')!
    const range = document.createRange()
    range.selectNodeContents(heading)
    getSelection()!.removeAllRanges()
    getSelection()!.addRange(range)
  })
  expect(await copyPrevented()).toBe('false')

  await page.evaluate(() => getSelection()!.removeAllRanges())
  expect(await copyPrevented()).toBe('true')
  await expect(page.getByText('Copied components.')).toBeAttached()
})

test('a failed save explains blocked navigation, offers leaving, and its toast passes axe', async ({ page }) => {
  await failProjectWrites(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await page.getByRole('button', { name: 'Add component', exact: true }).click()
  await page.getByRole('button', { name: /^Add Service / }).click()
  await expect(page.getByRole('button', { name: 'Retry save' })).toBeVisible()

  const toaster = page.locator('[data-sonner-toaster]')
  await expect(toaster).toHaveAttribute('data-sonner-theme', 'light')
  await page.getByRole('link', { name: 'Back to projects' }).click()
  const blocked = page.locator('[data-sonner-toast]', { hasText: 'Your latest changes are not saved.' })
  await expect(blocked).toBeVisible()
  await expect(page).toHaveURL(/\/design/)
  await expect(page.locator('[data-sonner-toast]', { hasText: 'Browser storage is full.' })).toHaveCount(1)

  await settleToasts(page)
  const results = await new AxeBuilder({ page }).include('[data-sonner-toaster]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([])

  await blocked.getByRole('button', { name: 'Leave anyway' }).click()
  await expect(page).toHaveURL(/\/app\/?$/)
})
