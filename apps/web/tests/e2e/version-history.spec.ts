import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from './test'
import { fromMore, importDocument } from './helpers'

// Version history from the Project menu: naming, comparing and restoring versions, against the
// static build.
const REPO = resolve(import.meta.dirname, '../../../..')
const SHOTS = 'test-results/version-history'
const BEFORE = JSON.parse(readFileSync(join(REPO, 'packages/model/fixtures/compare/before.cascade.json'), 'utf8')) as { name: string }
const NAME = BEFORE.name

const dialog = (page: Page): Locator => page.getByRole('dialog', { name: 'Version history' })
const list = (page: Page): Locator => dialog(page).getByRole('list', { name: 'Versions' })
const title = (page: Page, name: string): Locator => page.getByRole('heading', { level: 1, name, exact: true })

async function openHistory(page: Page): Promise<void> {
  await fromMore(page, 'Version history')
  await expect(dialog(page).getByText('Loading versions…')).toBeHidden()
}

async function saveVersion(page: Page, name: string): Promise<void> {
  await dialog(page).getByRole('textbox', { name: 'Save the current design as a version' }).fill(name)
  await dialog(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(list(page).getByRole('button', { name })).toBeVisible()
}

async function renameProject(page: Page, name: string): Promise<void> {
  await page.getByTestId('project-name').click()
  await page.getByTestId('project-name-input').fill(name)
  await page.keyboard.press('Enter')
  await expect(title(page, name)).toBeVisible()
}

async function close(page: Page): Promise<void> {
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toBeHidden()
  await expect(page.getByTestId('project-menu')).toBeFocused()
}

/** Replaces the text of every stored version, as damage to the browser's storage would. */
async function damageVersions(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('cascade')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const transaction = request.result.transaction('revisions', 'readwrite')
      const cursor = transaction.objectStore('revisions').openCursor()
      cursor.onsuccess = () => {
        if (!cursor.result) return
        cursor.result.update({ ...cursor.result.value, text: '{' })
        cursor.result.continue()
      }
      transaction.oncomplete = () => {
        request.result.close()
        resolve()
      }
    }
  }))
}

test('a saved version is compared, restored, undone and still restored after a reload', async ({ page }) => {
  await importDocument(page, BEFORE)
  await openHistory(page)
  await saveVersion(page, 'Baseline')
  await expect(dialog(page).getByRole('heading', { level: 3, name: 'Baseline' })).toBeVisible()
  await expect(dialog(page).getByText('No changes. Both have the same design.')).toBeVisible({ timeout: 30_000 })
  await close(page)

  await renameProject(page, 'Broken shop')
  await openHistory(page)
  await list(page).getByRole('button', { name: 'Baseline' }).click()
  await expect(dialog(page).getByText('From Baseline to the current design')).toBeVisible()
  await expect(dialog(page).getByRole('listitem').filter({ hasText: /^\s*Name:.*changed to\s*Broken shop\s*$/ })).toBeVisible()

  await dialog(page).getByRole('button', { name: 'Restore', exact: true }).click()
  await expect(dialog(page)).toBeHidden()
  await expect(title(page, NAME)).toBeVisible()
  const notice = page.locator('[data-sonner-toast]', { hasText: 'Restored “Baseline”.' })
  await notice.getByRole('button', { name: 'Undo' }).click()
  await expect(title(page, 'Broken shop')).toBeVisible()

  // The design from before the restore is a version too. Restore again, and let every save happen.
  await openHistory(page)
  await expect(list(page).getByRole('button', { name: /^Before restoring “Baseline”/ })).toBeVisible()
  await list(page).getByRole('button', { name: 'Baseline Saved by you' }).click()
  await dialog(page).getByRole('button', { name: 'Restore', exact: true }).click()
  await expect(title(page, NAME)).toBeVisible()
  await page.waitForTimeout(1500)
  await page.reload()
  await expect(title(page, NAME)).toBeVisible()
})

test('Undo in the restore notice never takes back a later edit', async ({ page }) => {
  await importDocument(page, BEFORE)
  await openHistory(page)
  await saveVersion(page, 'Baseline')
  await close(page)
  await renameProject(page, 'Broken shop')
  await openHistory(page)
  await list(page).getByRole('button', { name: 'Baseline' }).click()
  await dialog(page).getByRole('button', { name: 'Restore', exact: true }).click()
  await expect(title(page, NAME)).toBeVisible()
  const undo = page.locator('[data-sonner-toast]', { hasText: 'Restored “Baseline”.' }).getByRole('button', { name: 'Undo' })
  // The pointer over the notice keeps it open while the project is renamed by keyboard.
  await undo.hover()
  await page.getByTestId('project-name').press('Enter')
  await page.getByTestId('project-name-input').fill('Later edit')
  await page.keyboard.press('Enter')
  await expect(title(page, 'Later edit')).toBeVisible()
  await undo.click()
  await expect(page.getByText('You have made other changes since.')).toBeVisible()
  await expect(title(page, 'Later edit')).toBeVisible()
})

test('the browser lists the same changes as the command line', async ({ page }, info) => {
  // Records what the page asks its engine to compare and what the engine answers.
  await page.addInitScript(() => {
    const log: unknown[] = []
    Object.assign(globalThis, { comparisons: log })
    const Native = globalThis.Worker
    globalThis.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options)
        this.addEventListener('message', (event) => {
          if (event.data.type === 'compare') log.push(event.data)
        })
      }

      override postMessage(message: { type?: string }, options?: never): void {
        if (message.type === 'compare') log.push(message)
        super.postMessage(message, options)
      }
    }
  })
  await importDocument(page, BEFORE)
  await openHistory(page)
  await saveVersion(page, 'Baseline')
  await close(page)
  await renameProject(page, 'Größer → 商店')
  await openHistory(page)
  await list(page).getByRole('button', { name: 'Baseline' }).click()
  await expect(dialog(page).getByText(/changed to Größer/)).toBeVisible({ timeout: 30_000 })

  // Opening the history can start a comparison that the click replaces, so answers are matched by request.
  type Logged = { requestId: number, before?: string, after?: string, comparison?: unknown }
  const log = await page.evaluate(() => (globalThis as unknown as { comparisons: Logged[] }).comparisons)
  const request = log.findLast(entry => entry.before !== undefined)!
  const answer = log.find(entry => entry.requestId === request.requestId && entry.comparison !== undefined)!
  const [before, after] = [info.outputPath('before.json'), info.outputPath('after.json')]
  writeFileSync(before, request.before!)
  writeFileSync(after, request.after!)
  const native = execFileSync('dotnet', ['run', '--project', join(REPO, 'engine/src/Cascade.Cli'), '-c', 'Release', '--', 'compare', before, after], { encoding: 'utf8', stdio: 'pipe' })
  expect(answer.comparison).toEqual(JSON.parse(native))
})

test('versions can be named, compared with each other and deleted by keyboard', async ({ page }) => {
  await importDocument(page, BEFORE)
  await renameProject(page, 'Second name')
  await openHistory(page)

  // The imported design was kept automatically when the first edit replaced it.
  const automatic = list(page).getByRole('button', { name: /Automatic/ })
  await expect(automatic).toHaveCount(1)
  await automatic.focus()
  await page.keyboard.press('Enter')
  await dialog(page).getByRole('button', { name: 'Name and keep' }).press('Enter')
  const field = dialog(page).getByRole('textbox', { name: 'Version name' })
  await expect(field).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog(page).getByRole('button', { name: 'Name and keep' })).toBeFocused()
  await page.keyboard.press('Enter')
  await field.fill('As imported')
  await page.keyboard.press('Enter')
  await expect(list(page).getByRole('button', { name: 'As imported Saved by you' })).toBeVisible()
  await expect(dialog(page).getByRole('button', { name: 'Rename' })).toBeFocused()

  await saveVersion(page, 'Later')
  await dialog(page).getByRole('combobox', { name: 'Compare with' }).click()
  await page.getByRole('option', { name: /^As imported/ }).click()
  await expect(dialog(page).getByText('From As imported to Later')).toBeVisible()
  await expect(dialog(page).getByText(/changed to Second name/)).toBeVisible({ timeout: 30_000 })

  for (const name of ['Later', 'As imported']) {
    await list(page).getByRole('button', { name }).click()
    await dialog(page).getByRole('button', { name: 'Delete' }).press('Enter')
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete version' }).press('Enter')
    await expect(list(page).getByRole('button', { name })).toBeHidden()
  }
  await expect(dialog(page).getByText('No versions yet')).toBeVisible()
  await expect(dialog(page).getByRole('textbox', { name: 'Save the current design as a version' })).toBeFocused()
  await close(page)
  await expect(title(page, 'Second name')).toBeVisible()
})

test('a second tab can look and compare but not change', async ({ page, context }) => {
  await importDocument(page, BEFORE)
  await openHistory(page)
  await saveVersion(page, 'Baseline')
  const second = await context.newPage()
  await second.goto(page.url())
  await expect(title(second, NAME)).toBeVisible()
  await openHistory(second)
  await list(second).getByRole('button', { name: 'Baseline' }).click()
  await expect(dialog(second).getByText('No changes. Both have the same design.')).toBeVisible({ timeout: 30_000 })
  for (const name of ['Save', 'Restore', 'Rename', 'Delete']) {
    await expect(dialog(second).getByRole('button', { name, exact: true })).toBeDisabled()
  }
  await expect(dialog(second).getByText(/This project is open in another tab/).first()).toBeVisible()
})

test('a damaged version says so and can only be deleted', async ({ page }) => {
  await importDocument(page, BEFORE)
  await openHistory(page)
  await saveVersion(page, 'Baseline')
  await close(page)
  await damageVersions(page)
  await openHistory(page)
  await list(page).getByRole('button', { name: 'Baseline' }).click()
  await expect(dialog(page).getByRole('alert')).toContainText('This version cannot be read')
  await expect(dialog(page).getByRole('button', { name: 'Restore', exact: true })).toBeDisabled()
  await expect(dialog(page).getByRole('button', { name: 'Rename' })).toBeHidden()
  await dialog(page).getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete version' }).click()
  await expect(dialog(page).getByText('No versions yet')).toBeVisible()
})

test.describe('without the engine', () => {
  // A service worker would answer the requests this blocks.
  test.use({ serviceWorkers: 'block' })

  test('a version can still be seen and restored', async ({ page }) => {
    await page.route('**/_framework/**', route => route.abort())
    await importDocument(page, BEFORE)
    await openHistory(page)
    await saveVersion(page, 'Baseline')
    await close(page)
    await renameProject(page, 'Broken shop')
    await openHistory(page)
    await list(page).getByRole('button', { name: 'Baseline' }).click()
    await expect(dialog(page).getByText(/The changes could not be listed/)).toBeVisible({ timeout: 30_000 })
    await expect(dialog(page).getByTestId('architecture-preview')).toBeVisible()
    await dialog(page).getByRole('button', { name: 'Restore', exact: true }).click()
    await expect(title(page, NAME)).toBeVisible()
  })
})

test('versions can be compared and restored offline', async ({ page, context }) => {
  await importDocument(page, BEFORE)
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller) await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }))
  })
  // Reloading under the service worker lets it keep the engine's files, which it caches on first use.
  await page.reload()
  await page.getByRole('button', { name: /^(Architecture|Cloud|Pipeline) review/ }).click()
  await expect(page.getByText(/No issues found|\d+ errors?, \d+ warnings?/)).toBeVisible({ timeout: 30_000 })
  await context.setOffline(true)
  await page.reload()
  await openHistory(page)
  await saveVersion(page, 'Baseline')
  await close(page)
  await renameProject(page, 'Broken shop')
  await openHistory(page)
  await list(page).getByRole('button', { name: 'Baseline' }).click()
  await expect(dialog(page).getByText(/changed to Broken shop/)).toBeVisible({ timeout: 30_000 })
  await dialog(page).getByRole('button', { name: 'Restore', exact: true }).click()
  await expect(title(page, NAME)).toBeVisible()
})

test('version history is unavailable before the first save', async ({ page }) => {
  await page.goto('/app/sketch')
  await page.getByTestId('project-menu').click()
  await expect(page.getByRole('menuitem', { name: /Version history/ })).toBeDisabled()
})

for (const [width, height] of [[1440, 900], [850, 900], [320, 700]] as const) {
  test(`version history fits and is accessible at ${width} px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await importDocument(page, BEFORE)
    await openHistory(page)
    await saveVersion(page, 'Before the checkout change')
    await close(page)
    await renameProject(page, 'Shop with a new checkout')
    await openHistory(page)
    mkdirSync(SHOTS, { recursive: true })
    const shot = (name: string) => page.screenshot({ path: `${SHOTS}/${info.project.name}-${width}-${name}.png` })
    await shot('list')
    await list(page).getByRole('button', { name: 'Before the checkout change' }).click()
    await expect(dialog(page).getByText(/changed to Shop with a new checkout/)).toBeVisible({ timeout: 30_000 })
    await shot('version')
    const overflow = await dialog(page).evaluate(element => element.scrollWidth - element.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
    const { violations } = await new AxeBuilder({ page }).include('[data-testid="version-history"]').analyze()
    expect(violations).toEqual([])
    if (width < 768) {
      await expect(list(page)).toBeHidden()
      await dialog(page).getByRole('button', { name: 'All versions' }).click()
      await expect(list(page).getByRole('button', { name: 'Before the checkout change' })).toBeFocused()
    }
  })
}
