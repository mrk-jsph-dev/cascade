import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from './test'
import { fromMore, importDocument } from './helpers'

// The change plan from the Generate plan dialog, against the static build with the real engine.
const REPO = resolve(import.meta.dirname, '../../../..')
const SHOTS = 'test-results/change-plan'
const BEFORE_PATH = join(REPO, 'packages/model/fixtures/compare/before.cascade.json')
const AFTER_PATH = join(REPO, 'packages/model/fixtures/compare/after.cascade.json')
const BEFORE = JSON.parse(readFileSync(BEFORE_PATH, 'utf8'))
const AFTER = JSON.parse(readFileSync(AFTER_PATH, 'utf8'))
const FILE_NAME = 'e-commerce-platform-change-plan.zip'

const dialog = (page: Page): Locator => page.getByRole('dialog', { name: 'Generate plan package' })
const generate = (page: Page): Locator => dialog(page).getByRole('button', { name: 'Generate ZIP' })
const fileName = (page: Page): Locator => dialog(page).getByTestId('plan-file-name')
const changes = (page: Page): Locator => dialog(page).getByTestId('plan-changes')
const sha256 = (path: string): string => createHash('sha256').update(readFileSync(path)).digest('hex')

async function openDialog(page: Page): Promise<void> {
  await page.getByTestId('generate-plan').click()
  await expect(fileName(page)).toBeVisible({ timeout: 60_000 })
}

async function download(page: Page, name: string): Promise<string> {
  const event = page.waitForEvent('download')
  await generate(page).click()
  const file = await event
  const path = join(mkdtempSync(join(tmpdir(), 'cascade-change-')), name)
  await file.saveAs(path)
  return path
}

async function onlyChanges(page: Page): Promise<void> {
  await dialog(page).getByRole('radio', { name: 'Only what changed' }).check()
}

async function since(page: Page, option: string | RegExp): Promise<void> {
  await dialog(page).getByRole('combobox', { name: 'Since' }).click()
  await page.getByRole('option', { name: option }).click()
}

async function chooseFile(page: Page, content: string, name = 'architecture.json'): Promise<void> {
  await dialog(page).getByTestId('plan-since-file').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(content) })
}

async function rename(page: Page, name: string): Promise<void> {
  await page.getByTestId('project-name').click()
  await page.getByTestId('project-name-input').fill(name)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible()
}

function cli(...args: string[]): void {
  execFileSync('dotnet', ['run', '--project', join(REPO, 'engine/src/Cascade.Cli'), '-c', 'Release', '--', ...args], { stdio: 'pipe' })
}

test('a generated plan is remembered, and the next one can cover only what changed since', async ({ page }) => {
  test.setTimeout(120_000)
  await importDocument(page, BEFORE)
  await openDialog(page)
  await expect(dialog(page).getByRole('radio', { name: 'The whole system' })).toBeChecked()
  await download(page, 'full.zip')
  await expect(dialog(page).getByTestId('plan-remembered')).toHaveText(/This design is remembered in this browser/)

  // The same design again: there is nothing to plan yet.
  await onlyChanges(page)
  await expect(changes(page)).toContainText('There is nothing to plan. The design has not changed since the earlier one.')
  await expect(generate(page)).toBeDisabled()
  await expect(generate(page)).toHaveAccessibleDescription(/There is nothing to plan/)
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toBeHidden()

  await rename(page, 'E-commerce Platform 2')
  await openDialog(page)
  await onlyChanges(page)
  await expect(dialog(page).getByRole('combobox', { name: 'Since' })).toContainText('Full plan (generated ')
  await expect(changes(page)).toContainText('E-commerce Platform 2')
  await expect(fileName(page)).toHaveText('e-commerce-platform-2-change-plan.zip')
  await expect(dialog(page).getByRole('list', { name: 'Technical plan' }).getByRole('listitem')).toContainText(['README.md', 'PLAN-PROMPT.md', 'CHANGES.md'])
  await download(page, 'change.zip')
  await expect(dialog(page).getByTestId('plan-remembered')).toBeVisible()
  await page.keyboard.press('Escape')

  // Remembered designs are versions too.
  await fromMore(page, 'Version history')
  const versions = page.getByRole('dialog', { name: 'Version history' }).getByRole('list', { name: 'Versions' })
  await expect(versions.getByRole('button', { name: /^Change plan Plan generated/ })).toBeVisible()
  await expect(versions.getByRole('button', { name: /^Full plan Plan generated/ })).toBeVisible()
})

test('a change plan from a file is byte for byte the one of the command line', async ({ page }) => {
  test.setTimeout(240_000)
  await importDocument(page, AFTER)
  await openDialog(page)
  await onlyChanges(page)
  // Nothing is remembered, so only the file is left to choose.
  await expect(dialog(page).getByRole('combobox', { name: 'Since' })).toHaveText('An architecture.json file')
  await expect(generate(page)).toHaveAccessibleDescription('Choose the earlier design first.')

  await chooseFile(page, 'not a design', 'notes.txt')
  await expect(dialog(page).getByRole('alert')).toContainText('This design cannot be used:')
  await expect(generate(page)).toBeDisabled()

  const dir = mkdtempSync(join(tmpdir(), 'cascade-change-'))
  cli('plan', BEFORE_PATH, '--out', dir)
  const earlier = join(dir, 'e-commerce-platform-technical-and-non-functional-plan/architecture.json')
  await chooseFile(page, readFileSync(earlier, 'utf8'))
  await expect(fileName(page)).toHaveText(FILE_NAME)
  await expect(dialog(page).getByRole('alert')).toHaveCount(0)
  await expect(changes(page)).toContainText('EF Core')
  await expect(changes(page).getByRole('heading', { name: 'Nothing to build' })).toBeVisible()
  const browser = await download(page, 'browser.zip')

  await page.keyboard.press('Escape')
  const exported = page.waitForEvent('download')
  await fromMore(page, 'Export project')
  const current = join(dir, 'current.cascade.json')
  await (await exported).saveAs(current)
  const native = join(dir, 'native.zip')
  cli('plan', current, '--since', earlier, '--out', native)
  expect(sha256(browser)).toBe(sha256(native))
})

test('a file of the previous schema version adds no changes of its own, and another project is pointed out', async ({ page }) => {
  await importDocument(page, BEFORE)
  await openDialog(page)
  await onlyChanges(page)
  await chooseFile(page, JSON.stringify({ ...BEFORE, schemaVersion: 4 }))
  await expect(changes(page)).toContainText('The design has not changed since the earlier one.')
  await expect(dialog(page).getByText('This file is from another project')).toHaveCount(0)
  await chooseFile(page, JSON.stringify({ ...BEFORE, id: 'another-project', description: 'Other' }))
  await expect(dialog(page).getByText(`This file is from another project, “${BEFORE.name}”.`)).toBeVisible()
  await expect(generate(page)).toBeEnabled()
})

test('notes are said to be uncomparable when the earlier design holds none', async ({ page }) => {
  const pages = structuredClone(AFTER.pages) as Array<{ annotations?: unknown[] }>
  pages[0]!.annotations = [{ id: 'n-1', shape: 'note', text: 'Ask legal about retention.', x: 0, y: 0, width: 200, height: 100, includeInPlan: true }]
  await importDocument(page, { ...AFTER, pages })
  await openDialog(page)
  await onlyChanges(page)
  await chooseFile(page, JSON.stringify(BEFORE))
  await expect(changes(page)).toContainText('1 designer note in this plan may be new. The earlier design holds no notes to compare with.')
  await expect(generate(page)).toBeEnabled()
})

test('a named version can be the starting point', async ({ page }) => {
  await importDocument(page, BEFORE)
  await fromMore(page, 'Version history')
  const history = page.getByRole('dialog', { name: 'Version history' })
  await history.getByRole('textbox', { name: 'Save the current design as a version' }).fill('First build')
  await history.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(history.getByRole('list', { name: 'Versions' }).getByRole('button', { name: 'First build' })).toBeVisible()
  await page.keyboard.press('Escape')
  // The closing dialog returns focus to the project menu, which would end a rename that has started.
  await expect(history).toBeHidden()
  await expect(page.getByTestId('project-menu')).toBeFocused()
  await rename(page, 'Shop')
  await openDialog(page)
  await download(page, 'full.zip')
  await expect(dialog(page).getByTestId('plan-remembered')).toBeVisible()
  await onlyChanges(page)
  await since(page, /^First build/)
  await expect(fileName(page)).toHaveText('shop-change-plan.zip')
  await expect(changes(page)).toContainText('Shop')
})

test('with the project open in another tab the ZIP downloads but the design is not remembered', async ({ page, context }) => {
  await importDocument(page, BEFORE)
  await rename(page, 'Shop')
  await expect(page.getByText('Saved', { exact: false }).first()).toBeVisible()
  const second = await context.newPage()
  await second.goto(page.url())
  await second.getByTestId('generate-plan').click()
  await expect(fileName(second)).toBeVisible({ timeout: 60_000 })
  await download(second, 'full.zip')
  await expect(dialog(second).getByTestId('plan-remembered')).toContainText('was not remembered for a later change plan, because the project is open in another tab')
})

test('full storage does not stop the download', async ({ page }) => {
  await importDocument(page, BEFORE)
  await openDialog(page)
  await page.evaluate(() => {
    const add = IDBObjectStore.prototype.add
    IDBObjectStore.prototype.add = function (...args: Parameters<typeof add>) {
      if (this.name === 'revisions') throw new DOMException('Full', 'QuotaExceededError')
      return add.apply(this, args)
    }
  })
  await download(page, 'full.zip')
  await expect(dialog(page).getByTestId('plan-remembered')).toContainText('The ZIP was made, but its design was not remembered')
})

test('works by keyboard, is accessible and fits every width', async ({ page }) => {
  test.setTimeout(120_000)
  mkdirSync(SHOTS, { recursive: true })
  await importDocument(page, AFTER)
  const opener = page.getByTestId('generate-plan')
  await opener.focus()
  await page.keyboard.press('Enter')
  await expect(fileName(page)).toBeVisible({ timeout: 60_000 })
  await dialog(page).getByRole('radio', { name: 'The whole system' }).focus()
  await page.keyboard.press('ArrowDown')
  await expect(dialog(page).getByRole('radio', { name: 'Only what changed' })).toBeChecked()
  await chooseFile(page, JSON.stringify(BEFORE))
  await expect(fileName(page)).toHaveText(FILE_NAME)
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toBeHidden()
  await expect(opener).toBeFocused()

  // The toolbar is another one on a narrow screen, so the focus is checked before the resize.
  await openDialog(page)
  await onlyChanges(page)
  await chooseFile(page, JSON.stringify(BEFORE))
  await expect(fileName(page)).toHaveText(FILE_NAME)
  for (const width of [1440, 850, 320]) {
    await page.setViewportSize({ width, height: 900 })
    // The narrow layout replaces the wide one a moment after the resize.
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    const body = dialog(page).locator('.overflow-y-auto')
    expect(await body.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0)
    await page.waitForTimeout(300)
    const results = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([])
    writeFileSync(join(SHOTS, `change-plan-${width}.png`), await page.screenshot())
  }
})
