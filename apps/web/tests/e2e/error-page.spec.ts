import { expect, test, type Page } from '@playwright/test'

// The global error page (app/error.vue) replaces the whole app for an unknown address. Nuxt renders
// it instead of app.vue, so everything it uses must work without app-level providers.

function collectErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  return errors
}

test('an unknown address shows the not-found page with a single h1 and a way back', async ({ page }) => {
  await page.goto('/no-such-page')
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Reload' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Projects' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Projects' })).toBeVisible()
})

/**
 * Logged for every unknown address, whatever the page renders: the browser reports the HTTP 404
 * response, and Nuxt (4.7) logs each `app:error` as NUXT_E1005, which includes the router's
 * page-not-found error (pages/runtime/plugins/router.js → showError → app:error).
 */
const EXPECTED_404_LOGS = [/^Failed to load resource: the server responded with a status of 404/, /^\[NUXT_E1005\]$/]

test('the not-found page renders its whole header and logs no other errors', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/no-such-page')
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Settings' })).toBeVisible()
  expect(errors.filter(error => !EXPECTED_404_LOGS.some(expected => expected.test(error)))).toEqual([])
})
