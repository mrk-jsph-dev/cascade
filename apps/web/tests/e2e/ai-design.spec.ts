import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from './test'
import { fromMore, importDocument, openLibrary, openSidebar, settleToasts, showView } from './helpers'

// Designs with AI components, the recorded-decision editor, files from other schema versions, and
// the dialogs of the Design page that load the first time they are used, against the static build.
const FIXTURES = resolve(import.meta.dirname, '../../../../packages/model/fixtures')
const fixture = (path: string) => JSON.parse(readFileSync(join(FIXTURES, path), 'utf8')) as Record<string, unknown> & { name: string }
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const AI_KINDS = ['Model provider', 'Model gateway', 'Vector index', 'AI agent', 'Tool server']

const cards = (page: Page): Locator => page.locator('.vue-flow__node-arch')
const decisions = (page: Page): Locator => page.getByRole('dialog', { name: 'Decisions' })
const decisionForm = (page: Page, name: 'Add decision' | 'Edit decision'): Locator => page.getByRole('form', { name })

async function expectAccessible(page: Page, selector: string): Promise<void> {
  await expect.poll(() => page.evaluate(async () => {
    const running = document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity)
    await Promise.all(running.map(animation => animation.finished.catch(() => {})))
    return running.length
  })).toBe(0)
  const results = await new AxeBuilder({ page }).include(selector).withTags(WCAG).analyze()
  expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([])
}

async function openAssistant(page: Page, width = 1440): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await importDocument(page, fixture('readiness/ai-assistant.cascade.json'))
  await expect(cards(page)).toHaveCount(7)
}

async function exportedDesign(page: Page): Promise<{ decisions: Array<Record<string, unknown>> }> {
  const download = page.waitForEvent('download')
  await fromMore(page, 'Export project')
  const path = await (await download).path()
  return (JSON.parse(readFileSync(path, 'utf8')) as { design: { decisions: Array<Record<string, unknown>> } }).design
}

test('the library offers the AI kinds, and each is added as a component that is not simulated', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await expect(page.getByRole('heading', { name: 'Untitled', exact: true })).toBeVisible()
  await openLibrary(page)
  const library = page.getByRole('complementary', { name: 'Components' })
  const search = library.getByRole('searchbox', { name: 'Search components' })
  for (const [word, kind] of [['llm', 'Model provider'], ['rag', 'Vector index'], ['mcp', 'Tool server']] as const) {
    await search.fill(word)
    await expect(library.getByRole('button', { name: new RegExp(`^Add ${kind} `) })).toBeVisible()
  }
  await search.fill('')
  for (const kind of AI_KINDS) await library.getByRole('button', { name: new RegExp(`^Add ${kind} `) }).click()
  await expect(cards(page)).toHaveCount(AI_KINDS.length)
  await search.focus()
  await page.keyboard.press('Escape')

  const details = await openSidebar(page, 'Details')
  await expect(details.getByText('Not simulated').first()).toBeVisible()
  await showView(page, 'Outline')
  const outline = page.getByRole('list', { name: 'Components', exact: true })
  for (const kind of AI_KINDS) await expect(outline.getByRole('listitem').filter({ hasText: `${kind} ·` })).toContainText('· not simulated')
})

test('AI patterns are offered in a design with AI components and not in one without', async ({ page }) => {
  await openAssistant(page)
  await cards(page).filter({ hasText: 'Support Agent' }).click()
  let details = await openSidebar(page, 'Details')
  await details.getByRole('tab', { name: 'Requirements' }).click()
  await details.locator('[data-attribute="security"]').click()
  await expect(details.getByText('Least-privilege tools')).toBeVisible()

  await importDocument(page, fixture('readiness/simple-ready.cascade.json'))
  await cards(page).filter({ hasText: 'Order Service' }).click()
  details = await openSidebar(page, 'Details')
  await details.getByRole('tab', { name: 'Requirements' }).click()
  await details.locator('[data-attribute="security"]').click()
  await expect(details.getByRole('button', { name: 'Add requirement' })).toBeVisible()
  await expect(details.getByText('Guardrails')).toHaveCount(0)
})

test('decisions are added, linked, edited, superseded, undone and deleted by keyboard, and reach the plan', async ({ page }) => {
  test.setTimeout(240_000)
  await openAssistant(page)
  const details = await openSidebar(page, 'Details')
  const opener = details.getByRole('button', { name: 'Edit decisions' })
  await expect(details.getByText('One decision recorded.')).toBeVisible()
  await opener.focus()
  await page.keyboard.press('Enter')
  await expect(decisions(page).getByRole('list', { name: 'Decisions' })).toContainText('0001 · Accepted')
  await expectAccessible(page, '[role="dialog"]')

  // Empty fields are named and focused; nothing is saved.
  await decisions(page).getByRole('button', { name: 'Add decision' }).press('Enter')
  const form = decisionForm(page, 'Add decision')
  const title = form.getByRole('textbox', { name: 'Title' })
  await expect(title).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(form.getByText('Enter a name.')).toBeVisible()
  await expect(form.getByText('Say what was decided.')).toBeVisible()
  await expect(title).toBeFocused()

  await page.keyboard.type('Answer only from the articles')
  await form.getByRole('textbox', { name: 'Decision', exact: true }).fill('The agent answers from retrieved articles.')
  await form.getByRole('textbox', { name: 'Rationale' }).fill('Customers can check the source.')
  const related = form.getByRole('combobox', { name: 'Related to' })
  await related.press('Enter')
  await page.getByRole('option', { name: 'AI agent: Support Agent' }).press('Enter')
  await expect(form.getByRole('list', { name: 'Related items' })).toContainText('AI agent: Support Agent')
  await expectAccessible(page, '[role="dialog"]')
  await page.getByRole('button', { name: 'Save decision' }).press('Enter')

  const list = decisions(page).getByRole('list', { name: 'Decisions' })
  const added = list.getByRole('button', { name: /^Answer only from the articles/ })
  await expect(added).toBeFocused()
  await expect(added).toContainText('0002 · Proposed')

  // Deleting the first record would renumber the second, so the question says so.
  await list.getByRole('button', { name: 'Delete decision Call models only through the gateway' }).press('Enter')
  const question = decisions(page).getByRole('group', { name: 'Delete Call models only through the gateway?' })
  await expect(question).toContainText('the records after it get new numbers')
  await expect(question.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await expectAccessible(page, '[role="dialog"]')
  await question.getByRole('button', { name: 'Mark superseded' }).press('Enter')
  await expect(list).toContainText('0001 · Superseded')

  await page.keyboard.press('Escape')
  await expect(decisions(page)).toBeHidden()
  await expect(opener).toBeFocused()
  expect((await exportedDesign(page)).decisions.map(d => [d.title, d.status, d.relatedIds])).toEqual([
    ['Call models only through the gateway', 'superseded', ['n-gateway', 'n-model']],
    ['Answer only from the articles', 'proposed', ['n-agent']],
  ])

  await page.getByTestId('generate-plan').click()
  const plan = page.getByRole('dialog', { name: 'Generate plan package' })
  await expect(plan.getByText('decisions/0002-answer-only-from-the-articles.md')).toBeVisible({ timeout: 60_000 })
  await page.keyboard.press('Escape')

  // One undo step per action: superseding, then adding.
  const undo = page.getByRole('button', { name: 'Undo' })
  await undo.click()
  await undo.click()
  await expect(details.getByText('One decision recorded.')).toBeVisible()
  await expect(undo).toBeDisabled()

  await opener.click()
  await decisions(page).getByRole('button', { name: /^Delete decision/ }).click()
  await decisions(page).getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(decisions(page).getByText('No decisions recorded yet.')).toBeVisible()
  await expect(decisions(page).getByRole('button', { name: 'Add decision' })).toBeFocused()
})

test('an imported decision whose id is "new" is edited in place, not added again', async ({ page }) => {
  const doc = fixture('readiness/ai-assistant.cascade.json')
  const design = doc.design as { decisions: Array<{ id: string, title: string }> }
  design.decisions[0]!.id = 'new'
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, doc)
  const details = await openSidebar(page, 'Details')
  await details.getByRole('button', { name: 'Edit decisions' }).click()
  const record = decisions(page).getByRole('button', { name: /^Call models only/ })
  await record.click()

  // Going back returns to the record, as it does for any other decision.
  await expect(decisionForm(page, 'Edit decision')).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(record).toBeFocused()

  await record.click()
  await decisionForm(page, 'Edit decision').getByRole('textbox', { name: 'Title' }).fill('Use the gateway')
  await page.getByRole('button', { name: 'Save decision' }).click()
  await expect(decisions(page).getByRole('button', { name: /^Use the gateway/ })).toBeFocused()
  await page.keyboard.press('Escape')
  expect((await exportedDesign(page)).decisions.map(d => [d.id, d.title])).toEqual([['new', 'Use the gateway']])
})

test('leaving the decision form with unsaved text asks first, and unchanged forms close at once', async ({ page }) => {
  await openAssistant(page)
  const details = await openSidebar(page, 'Details')
  const opener = details.getByRole('button', { name: 'Edit decisions' })
  await opener.click()
  const record = decisions(page).getByRole('button', { name: /^Call models only/ })
  await record.click()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(record).toBeFocused()

  await record.click()
  const form = decisionForm(page, 'Edit decision')
  const rationale = form.getByRole('textbox', { name: 'Rationale' })
  await rationale.fill('A long explanation that would be lost.')
  await page.keyboard.press('Escape')
  const question = page.getByRole('group', { name: 'Discard your changes?' })
  await expect(question.getByRole('button', { name: 'Keep editing' })).toBeFocused()
  await expectAccessible(page, '[role="dialog"]')
  // Escape answers the question with "keep", so pressing it twice never loses the text.
  await page.keyboard.press('Escape')
  await expect(question).toBeHidden()
  await expect(form.getByRole('textbox', { name: 'Title' })).toBeFocused()
  await expect(rationale).toHaveValue('A long explanation that would be lost.')

  await page.getByRole('button', { name: 'Back' }).click()
  await question.getByRole('button', { name: 'Discard' }).click()
  await expect(record).toBeFocused()
  await record.click()
  await expect(rationale).not.toHaveValue('A long explanation that would be lost.')

  await form.getByRole('textbox', { name: 'Title' }).fill('Never saved')
  await page.keyboard.press('Escape')
  await question.getByRole('button', { name: 'Discard' }).press('Enter')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(opener).toBeFocused()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
})

test('the decision editor fits a 320 px screen', async ({ page }) => {
  await openAssistant(page, 320)
  await page.getByRole('button', { name: 'Sidebar', exact: true }).click()
  await page.getByRole('button', { name: 'Edit decisions' }).click()
  await decisions(page).getByRole('button', { name: /^Call models only/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit decision' })
  await expect(dialog.getByRole('list', { name: 'Related items' })).toBeVisible()
  for (const control of await dialog.locator('button, input, textarea').all()) {
    if (!(await control.isVisible())) continue
    const box = (await control.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(320)
  }
  await expect(page.getByRole('button', { name: 'Save decision' })).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await expectAccessible(page, '[role="dialog"]')
})

test('a project file from schema version 1 opens, and one from a future version is refused whole', async ({ page }) => {
  await page.goto('/app')
  const future = { ...fixture('minimal.cascade.json'), schemaVersion: 99, name: 'From the future' }
  await page.locator('input[type="file"]').setInputFiles({ name: 'future.cascade.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(future)) })
  await expect(page.getByRole('alert').filter({ hasText: 'future.cascade.json' })).toContainText('newer version of Cascade')
  await expect(page).toHaveURL(/\/app$/)
  await expect(page.getByText('No projects yet')).toBeVisible()

  const old = fixture('full.v1.cascade.json')
  expect(old.schemaVersion).toBe(1)
  await importDocument(page, old)
  await expect(cards(page)).toHaveCount((old.nodes as unknown[]).length)
  const download = page.waitForEvent('download')
  await fromMore(page, 'Export project')
  const saved = JSON.parse(readFileSync(await (await download).path(), 'utf8')) as { schemaVersion: number }
  expect(saved.schemaVersion).toBe(4)
})

for (const { name, count, record, guide } of [
  { name: 'Support Assistant', count: 9, record: '0001-use-an-agent-instead-of-a-fixed-pipeline', guide: '/docs/pattern-support-assistant' },
  { name: 'Document Extraction', count: 6, record: '0001-use-fixed-steps-instead-of-an-agent', guide: '/docs/pattern-document-extraction' },
]) {
  test(`the ${name} template opens as a copy whose plan can be generated`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/templates')
    const card = page.getByRole('article', { name })
    await expect(card).toContainText('Not simulated')
    await expect(card.getByRole('link')).toHaveAttribute('href', guide)
    await card.getByRole('button', { name: 'Open as copy' }).click()
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(cards(page)).toHaveCount(count)
    await page.getByTestId('generate-plan').click()
    const plan = page.getByRole('dialog', { name: 'Generate plan package' })
    await expect(plan.getByText(`decisions/${record}.md`)).toBeVisible({ timeout: 60_000 })
    await expect(plan.getByRole('button', { name: 'Generate ZIP' })).toBeEnabled()
  })
}

test('changing a service to an AI agent and undoing it keeps the component and its connections', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, fixture('readiness/simple-ready.cascade.json'))
  const before = await cards(page).count()
  const service = cards(page).filter({ hasText: 'Order Service' })
  await service.click()
  const details = await openSidebar(page, 'Details')
  const kind = details.getByRole('combobox', { name: 'Kind' })
  await kind.click()
  await page.getByRole('option', { name: 'AI agent', exact: true }).click()
  await details.getByRole('button', { name: 'Change to AI agent' }).click()
  await expect(service.locator('.arch-node')).toHaveAttribute('data-kind', 'agent')
  await expect(kind).toHaveText(/AI agent/)
  await expect(cards(page)).toHaveCount(before)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(service.locator('.arch-node')).toHaveAttribute('data-kind', 'service')
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
})

test.describe('dialogs that load on first use keep the keyboard inside them', () => {
  test('renaming a page on a phone focuses the name', async ({ page }) => {
    await openAssistant(page, 320)
    await settleToasts(page)
    await page.getByRole('button', { name: /^Page: / }).click()
    await page.getByRole('menuitem', { name: /^Rename/ }).click()
    const dialog = page.getByRole('dialog', { name: 'Rename page' })
    await expect(dialog.getByRole('textbox', { name: 'Page name' })).toBeFocused()
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('Assistant')
    await page.keyboard.press('Enter')
    await expect(dialog).toBeHidden()
    await expect(page.getByRole('button', { name: /Assistant/ }).first()).toBeVisible()
  })

  test('deleting a component that is on two pages asks; Escape changes nothing and confirming deletes it', async ({ page }) => {
    const doc = fixture('readiness/ai-assistant.cascade.json')
    const [first] = doc.pages as Array<{ id: string, name: string, layout: { nodes: unknown[] } }>
    doc.pages = [first, { ...structuredClone(first!), id: 'page-two', name: 'Second' }]
    await page.setViewportSize({ width: 1440, height: 900 })
    await importDocument(page, doc)
    await cards(page).filter({ hasText: 'Ticket Tools' }).click()
    await page.keyboard.press('Delete')
    const dialog = page.getByRole('alertdialog', { name: 'Delete from the whole project?' })
    await expect(dialog).toBeVisible()
    await expect.poll(() => dialog.evaluate(el => el.contains(document.activeElement))).toBe(true)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(cards(page)).toHaveCount(7)

    // Confirming removes it from every page, as one step to undo.
    await page.keyboard.press('Delete')
    await dialog.getByRole('button', { name: 'Delete from project' }).click()
    await expect(dialog).toBeHidden()
    await expect(cards(page)).toHaveCount(6)
    await page.getByRole('tab', { name: 'Second' }).click()
    await expect(cards(page)).toHaveCount(6)
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(cards(page)).toHaveCount(7)
  })
})
