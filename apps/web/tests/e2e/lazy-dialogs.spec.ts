import { expect, test, type Page } from './test'
import { tools } from './helpers'

// The service worker keeps every chunk, so it is blocked here: the test needs the downloads to fail.
test.use({ serviceWorkers: 'block' })

/** Opens an example in Design, then makes every script that is not loaded yet fail to download. */
async function openWithBrokenDownloads(page: Page): Promise<() => Promise<void>> {
  await page.goto('/templates')
  await page.getByRole('article', { name: 'Digital Wallet' }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Digital Wallet' })).toBeVisible()
  await page.waitForLoadState('networkidle')
  const pattern = /\/_nuxt\/.*\.js/
  await page.route(pattern, route => route.abort())
  return () => page.unroute(pattern)
}

test('a dialog that cannot be downloaded says so, and can be closed and retried', async ({ page }) => {
  const restore = await openWithBrokenDownloads(page)
  const opener = page.getByRole('button', { name: 'Generate plan', exact: true })
  const failure = page.getByRole('dialog', { name: 'Generate plan did not load' })

  await opener.click()
  await expect(failure.getByRole('alert')).toContainText('Check your connection, then try again.')

  // Closing undoes the request, so the same button asks again.
  await failure.getByRole('button', { name: 'Close' }).first().click()
  await expect(failure).toBeHidden()
  await expect(opener).toBeFocused()
  await opener.click()
  await expect(failure).toBeVisible()

  await restore()
  await failure.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('dialog', { name: 'Generate plan package' })).toBeVisible()
  await expect(failure).toBeHidden()
})

test('after a failed retry, Reload saves the project and recovers', async ({ page }) => {
  const restore = await openWithBrokenDownloads(page)
  await page.getByRole('button', { name: 'Generate plan', exact: true }).click()
  const failure = page.getByRole('dialog', { name: 'Generate plan did not load' })
  await expect(failure.getByRole('button', { name: 'Reload page' })).toBeHidden()
  await failure.getByRole('button', { name: 'Try again' }).click()
  await expect(failure.getByRole('alert')).toContainText('It still did not load.')

  await restore()
  await failure.getByRole('button', { name: 'Reload page' }).click()
  await expect(failure).toBeHidden()
  await expect(page.getByRole('heading', { level: 1, name: 'Digital Wallet' })).toBeVisible()
  await page.getByRole('button', { name: 'Generate plan', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Generate plan package' })).toBeVisible()
})

test('a popover and the shortcut list say when they cannot be downloaded, and load on a retry', async ({ page }) => {
  const restore = await openWithBrokenDownloads(page)
  const picker = page.getByRole('dialog', { name: 'Add component' })
  await tools(page).getByRole('button', { name: 'Add component' }).click()
  await expect(page.getByText('That did not load. Check your connection, then open it again.')).toBeVisible()
  await expect(tools(page).getByRole('button', { name: 'Add component' })).toHaveAttribute('aria-expanded', 'false')

  await page.keyboard.press('?')
  const sheet = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
  await sheet.getByRole('button', { name: 'All pages' }).click()
  await expect(sheet.getByRole('alert')).toContainText('The list did not load.')
  await restore()
  await sheet.getByRole('button', { name: 'Try again' }).click()
  await expect(sheet.getByRole('alert')).toBeHidden()
  await expect(sheet.getByRole('heading', { level: 3 }).first()).toBeVisible()
  await page.keyboard.press('Escape')

  await tools(page).getByRole('button', { name: 'Add component' }).click()
  await expect(picker.getByRole('searchbox')).toBeVisible()
})
