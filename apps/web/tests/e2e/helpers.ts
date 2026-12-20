import { expect, type Page } from '@playwright/test'

/**
 * Waits until no toast is mid-transition. axe blends colors through ancestor opacity, so a toast
 * sampled during sonner's enter transition reports contrast it does not have once settled.
 */
export async function settleToasts(page: Page): Promise<void> {
  await expect.poll(() => page.locator('[data-sonner-toaster]').evaluate(async (toaster) => {
    const running = toaster.getAnimations({ subtree: true })
    await Promise.all(running.map(animation => animation.finished.catch(() => {})))
    return running.length
  })).toBe(0)
}

/** Imports a document through the Projects page and waits for its Design page to open. */
export async function importDocument(page: Page, doc: { name: string }): Promise<void> {
  await page.goto('/app')
  await page.locator('input[type="file"]').setInputFiles({ name: 'design.cascade.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) })
  await expect(page).toHaveURL(/\/app\/p\/[^/]+\/design$/)
  await expect(page.getByRole('heading', { level: 1, name: doc.name })).toBeVisible()
}
