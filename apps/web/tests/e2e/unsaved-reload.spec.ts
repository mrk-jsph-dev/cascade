import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, test, type Page } from './test'
import { backToProjects, fromMore, importDocument, openSidebar, place } from './helpers'

// A page that is reloaded or closed gets no time to finish a database write. These tests leave the
// page right after a change, before the autosave delay has passed, and look for the change afterwards.
const REPO = resolve(import.meta.dirname, '../../../..')
const DESIGN = JSON.parse(readFileSync(`${REPO}/packages/model/fixtures/compare/before.cascade.json`, 'utf8')) as { name: string }

const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true })
const copies = (page: Page) => page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('cascade:recovery:')).length)

/** Renames the project; Enter makes the edit, and nothing waits for it to be saved. */
async function rename(page: Page, name: string): Promise<void> {
  await page.getByTestId('project-name').click()
  await page.getByTestId('project-name-input').fill(name)
  await page.keyboard.press('Enter')
}

test('an edit made just before a reload is still there, and can be saved again', async ({ page }) => {
  await importDocument(page, DESIGN)
  for (const name of ['Edited once', 'Edited twice', 'Edited three times']) {
    await rename(page, name)
    await page.reload()
    await expect(title(page, name)).toBeVisible()
  }
  await expect.poll(() => copies(page)).toBe(0)
  await page.reload()
  await expect(title(page, 'Edited three times')).toBeVisible()
})

test('an edit made just before leaving for another address is kept', async ({ page }) => {
  await importDocument(page, DESIGN)
  const address = page.url()
  await rename(page, 'Left quickly')
  await page.goto('/docs')
  await page.goto(address)
  await expect(title(page, 'Left quickly')).toBeVisible()
})

test('text still being typed in a field is kept, and invalid text is not', async ({ page }) => {
  await importDocument(page, DESIGN)
  const name = async () => (await openSidebar(page, 'Details')).getByRole('textbox', { name: 'Name', exact: true })
  await (await name()).fill('Typed but not confirmed')
  await page.reload()
  await expect(title(page, 'Typed but not confirmed')).toBeVisible()

  await (await name()).fill('')
  await page.reload()
  await expect(title(page, 'Typed but not confirmed')).toBeVisible()
})

test('a new sketch keeps its first change when it is reloaded at once', async ({ page }) => {
  await page.goto('/app/sketch')
  await expect(title(page, 'Untitled')).toBeVisible()
  // The first change creates the project.
  await place(page, 'Service')
  await expect(page.locator('.vue-flow__node-arch')).toHaveCount(1)
  await page.reload()
  await expect(page.locator('.vue-flow__node-arch')).toHaveCount(1)
  await backToProjects(page)
  await expect(page.getByRole('list', { name: 'Projects' }).getByRole('listitem')).toHaveCount(1)
})

test('the browser asks before leaving when the safety copy cannot be written', async ({ page }) => {
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key.startsWith('cascade:recovery:')) throw new DOMException('full', 'QuotaExceededError')
      setItem.call(this, key, value)
    }
  })
  await importDocument(page, DESIGN)
  const asked: string[] = []
  page.on('dialog', (dialog) => {
    asked.push(dialog.type())
    void dialog.accept()
  })
  await rename(page, 'No room for a copy')
  await page.reload()
  expect(asked).toEqual(['beforeunload'])

  // With nothing left to save, leaving is not questioned.
  await expect(page.getByTestId('project-name')).toBeVisible()
  await page.reload()
  expect(asked).toHaveLength(1)
})

test('a copy older than the stored project becomes a version instead of replacing it', async ({ page }) => {
  await importDocument(page, DESIGN)
  const address = page.url()
  const id = address.split('/')[5]!
  await page.goto('/docs')
  await page.evaluate(([key, value]) => localStorage.setItem(key!, value!), [
    `cascade:recovery:${id}`,
    JSON.stringify({ text: JSON.stringify({ ...DESIGN, id, name: 'Older copy' }), bases: ['2020-01-01T00:00:00.000Z'] }),
  ])
  await page.goto(address)
  await expect(title(page, DESIGN.name)).toBeVisible()
  await expect(page.getByText('Unsaved changes from an earlier visit are kept in Version history.')).toBeVisible()
  await fromMore(page, 'Version history')
  await expect(page.getByRole('dialog', { name: 'Version history' }).getByRole('button', { name: /Unsaved changes/ })).toBeVisible()
  expect(await copies(page)).toBe(0)
})

test('a second tab leaves the first tab’s copy alone', async ({ page, context }) => {
  await importDocument(page, DESIGN)
  await page.evaluate(() => localStorage.setItem(`cascade:recovery:${location.pathname.split('/')[3]}`, '{"text":"{}","bases":[]}'))
  const second = await context.newPage()
  await second.goto(page.url())
  await expect(title(second, DESIGN.name)).toBeVisible()
  await expect(second.getByText(/another tab/i).first()).toBeVisible()
  expect(await copies(second)).toBe(1)
})

test('a damaged copy is dropped and the stored project opens', async ({ page }) => {
  await importDocument(page, DESIGN)
  const address = page.url()
  await page.goto('/docs')
  await page.evaluate(id => localStorage.setItem(`cascade:recovery:${id}`, '{"text":'), address.split('/')[5]!)
  await page.goto(address)
  await expect(title(page, DESIGN.name)).toBeVisible()
  expect(await copies(page)).toBe(0)
})
