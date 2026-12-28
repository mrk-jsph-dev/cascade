import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from './test'
import { expectFocusKeepsCanvasInPlace, hoverCard, importDocument, openSidebar, settleToasts } from './helpers'

// Semantic design editing in the Design workspace: the connection popover, technology picker,
// project structure, quality requirements, overlays and the design review, against the static
// build with the real engine. Covers pointer and keyboard paths, Escape and focus return, and the
// narrow layouts where popovers become dialogs or in-drawer views.

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

async function expectAccessible(page: Page, selector: string): Promise<void> {
  // Popovers, dialogs and toasts fade and scale in; axe blends colors through opacity, so a
  // surface sampled mid-animation reports contrast it does not have once settled.
  await expect.poll(() => page.evaluate(async () => {
    // Spinners repeat forever and never finish; only finite enter/exit animations are awaited.
    const running = document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity)
    await Promise.all(running.map(animation => animation.finished.catch(() => {})))
    return running.length
  })).toBe(0)
  const results = await new AxeBuilder({ page }).include(selector).withTags(WCAG).analyze()
  expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => `${n.target.join(' ')} (${n.failureSummary})`).join(', ')}`)).toEqual([])
}

async function openWallet(page: Page, width = 1440): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/templates')
  await page.getByRole('article', { name: 'Digital Wallet' }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Digital Wallet' })).toBeVisible()
  await expect(page.locator('.vue-flow__node-arch')).toHaveCount(10)
}

const node = (page: Page, name: string) => page.locator('.vue-flow__node-arch', { hasText: name })
const publishEdge = (page: Page) => page.locator('.vue-flow__edge[aria-label^="Publish connection"]')
// Clicks the line itself: Firefox reports a larger box for the edge group, whose middle is empty canvas.
const selectPublishEdge = (page: Page) => publishEdge(page).locator('.vue-flow__edge-interaction').click({ force: true })
const inspector = (page: Page, surface: 'complementary' | 'dialog' = 'complementary') => page.getByRole(surface, { name: 'Details' })
const transform = (page: Page) => page.locator('.vue-flow__viewport').evaluate(el => getComputedStyle(el).transform)

async function openInspectorFor(page: Page, name: string, surface: 'complementary' | 'dialog' = 'complementary'): Promise<Locator> {
  await node(page, name).click()
  await openSidebar(page, 'Details')
  const panel = inspector(page, surface)
  await expect(panel.getByRole('heading', { level: 2, name })).toBeVisible()
  return panel
}

test('one sidebar holds Details, Review and Quality; the review badge sits in the bottom right', async ({ page }) => {
  await openWallet(page)
  await expect(page.getByTestId('canvas-status')).toHaveText(/^\s*Architecture review/)
  await openSidebar(page, 'Details')
  expect(await page.getByRole('tablist', { name: 'Sidebar' }).getByRole('tab').allTextContents()).toEqual([
    'Details', expect.stringMatching(/^Review/), 'Quality',
  ])
  await expect(page.getByRole('navigation', { name: 'Canvas panels' })).toHaveCount(0)
})

test('the connection popover edits meaning in place, closes with Escape and returns focus', async ({ page }) => {
  await openWallet(page)
  await selectPublishEdge(page)
  const edit = page.getByRole('button', { name: 'Edit connection Publish' })
  await edit.click()
  const popover = page.getByRole('dialog', { name: 'Connection' })
  await expect(popover).toBeVisible()
  await expect(popover).toContainText('Asynchronous message (publish)')
  await expect(popover).toContainText('Wallet Service')
  await expect(popover).toContainText('Message Broker')
  // A typed connection has no purpose field; its kind follows from the components.
  await expect(popover.getByRole('textbox', { name: 'Purpose' })).toHaveCount(0)
  await expectAccessible(page, '[data-connection-popover]')

  await page.keyboard.press('Escape')
  await expect(popover).toBeHidden()
  await expect(edit).toBeFocused()
  await expect(publishEdge(page)).toHaveClass(/selected/)

  // Configure opens the edge inspector without changing the selection.
  await edit.click()
  await popover.getByRole('button', { name: 'Configure' }).click()
  await expect(inspector(page).getByRole('heading', { level: 2, name: 'Wallet Service → Message Broker' })).toBeVisible()
})

test('a connection can be selected and its popover opened with the keyboard', async ({ page }) => {
  await openWallet(page)
  await publishEdge(page).focus()
  await page.keyboard.press('Enter')
  await expect(publishEdge(page)).toHaveClass(/selected/)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Connection' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Edit connection Publish' })).toBeFocused()
})

for (const zoomSteps of [4, 8] as const) {
  test(`focus on a card outside the view pans to it and leaves the canvas unscrolled, ${zoomSteps} zoom steps in`, async ({ page }) => {
    await openWallet(page)
    await expectFocusKeepsCanvasInPlace(page, node(page, 'Statement Worker'), node(page, 'Statements DB'), zoomSteps)
  })
}

test('a drop with no allowed kind becomes a draft, whose toast passes axe, and the draft records its purpose', async ({ page }) => {
  await openWallet(page)
  const database = node(page, 'Ledger DB')
  const target = node(page, 'Statements DB')
  await hoverCard(database)
  // The handle is a strip on the card edge; its target extends outward, so press just outside.
  const handle = (await database.locator('.vue-flow__handle-right').boundingBox())!
  const box = (await target.boundingBox())!
  await page.mouse.move(handle.x + 6, handle.y + handle.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 })
  await page.mouse.up()

  const toast = page.locator('[data-sonner-toast]', { hasText: 'Connected as a draft: its meaning is not chosen yet, so the plan will be marked as a draft.' })
  await expect(toast).toBeVisible()
  await settleToasts(page)
  await expectAccessible(page, '[data-sonner-toaster]')

  const draft = page.locator('.vue-flow__edge[aria-label^="Draft connection from Ledger DB to Statements DB"]')
  await expect(draft).toHaveClass(/selected/)
  await page.getByRole('button', { name: 'Edit connection Draft' }).click()
  const popover = page.getByRole('dialog', { name: 'Connection' })
  await expect(popover).toContainText('Not chosen yet (draft)')
  const use = popover.getByRole('button', { name: 'Use a supported kind' })
  await expect(use).toBeDisabled()
  await expect(use).toHaveAccessibleDescription('A database has no outgoing connections.')
  const purpose = popover.getByRole('textbox', { name: 'Purpose' })
  await purpose.fill('Fraud checks read ledger history')
  await purpose.press('Enter')
  await expect(draft).toHaveAttribute('aria-label', /Fraud checks read ledger history/)
})

test('refining a draft in the popover is one undo step', async ({ page }) => {
  await openWallet(page)
  await node(page, 'Statement Worker').click()
  await page.keyboard.press('c')
  const dialog = page.getByRole('dialog', { name: /^Connect Statement Worker to/ })
  await dialog.getByRole('button', { name: 'Connect to Fraud Screening as a draft' }).click()
  const draft = page.locator('.vue-flow__edge[aria-label^="Draft connection from Statement Worker to Fraud Screening"]')
  // The new draft is selected and brought into view; clicking its path is unnecessary and would
  // depend on where the rounded route leaves empty space inside its bounding box.
  await expect(draft).toHaveClass(/selected/)
  await page.getByRole('button', { name: 'Edit connection Draft' }).click()
  await page.getByRole('dialog', { name: 'Connection' }).getByRole('button', { name: 'Use HTTP' }).click()
  await expect(page.locator('.vue-flow__edge[aria-label^="HTTP connection from Statement Worker to Fraud Screening"]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(draft).toHaveCount(1)
})

test('the technology picker lists only catalog options and records the choice with its provenance', async ({ page }) => {
  await openWallet(page)
  const panel = await openInspectorFor(page, 'Wallet Service')
  await panel.getByRole('tab', { name: 'Technology' }).click()
  const hosting = panel.getByRole('button', { name: /^Hosting/ })
  await expect(hosting).toContainText('Not chosen yet')
  await hosting.click()
  const picker = page.getByRole('dialog', { name: /^Hosting/ })
  await expect(picker).toBeVisible()
  await expect(picker.locator('[data-option="azure"]')).toBeEnabled()
  await expect(picker.locator('[data-option="aws"]')).toBeEnabled()
  await expect(picker.locator('[data-option="gcp"]')).toBeEnabled()
  await expectAccessible(page, '[data-slot="popover-content"]')

  await page.keyboard.press('Escape')
  await expect(picker).toBeHidden()
  await expect(hosting).toBeFocused()

  await hosting.click()
  await picker.locator('[data-option="local"]').click()
  await expect(hosting).toContainText('Local (Docker Compose)')
  await expect(panel.getByText('Chosen by you')).toBeVisible()

  await hosting.click()
  await picker.getByRole('button', { name: 'Leave to coding agent' }).click()
  await expect(hosting).toContainText('Left to the coding agent')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(hosting).toContainText('Local (Docker Compose)')
})

test('project structure is previewed, applied in one step and discarded with Back', async ({ page }) => {
  await openWallet(page)
  const panel = await openInspectorFor(page, 'Wallet Service')
  const row = panel.getByRole('button', { name: /^Project structure/ })
  await expect(row).toContainText('Not decided yet')
  await row.click()
  const dialog = page.getByRole('dialog', { name: 'Project structure' })
  await dialog.getByRole('combobox', { name: 'Code organization' }).click()
  await page.getByRole('option', { name: 'Vertical Slice' }).click()
  await dialog.getByRole('textbox', { name: 'New module name' }).fill('Transfers')
  await dialog.getByRole('button', { name: 'Add', exact: true }).click()
  const tree = dialog.getByRole('group', { name: 'Illustrative folder tree' })
  await expect(tree).toContainText('Features/')
  await expect(tree).toContainText('Transfers/')
  await expect(dialog).toContainText('Exports a structure specification, not application source files.')
  await expectAccessible(page, '[role="dialog"]')
  await dialog.getByRole('button', { name: 'Use structure' }).click()
  await expect(dialog).toBeHidden()
  await expect(row).toBeFocused()
  await expect(row).toContainText('Vertical Slice')

  // Back discards unsaved edits.
  await row.click()
  await dialog.getByRole('combobox', { name: 'Code organization' }).click()
  await page.getByRole('option', { name: 'Layered' }).click()
  await dialog.getByRole('button', { name: 'Back' }).click()
  await expect(row).toContainText('Vertical Slice')

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(row).toContainText('Not decided yet')
})

test('quality requirements keep targets only when decided and appear on overlays', async ({ page }) => {
  await openWallet(page)
  const panel = await openInspectorFor(page, 'Wallet Service')
  await panel.getByRole('tab', { name: 'Requirements' }).click()
  await panel.locator('[data-attribute="reliability"]').click()
  await panel.getByRole('button', { name: 'Add requirement' }).click()
  const form = panel.getByRole('form', { name: /Add requirement/ })
  await form.getByRole('textbox', { name: 'Requirement', exact: true }).fill('Recover from ledger outages')
  const target = form.getByRole('switch', { name: 'Measurable target' })
  await target.click()
  await form.getByRole('textbox', { name: 'Metric' }).fill('Recovery time')
  await form.getByRole('textbox', { name: 'Value' }).fill('15')
  await form.getByRole('textbox', { name: 'Unit' }).fill('min')

  // An undecided requirement cannot keep a target.
  await form.getByRole('combobox', { name: 'Decision' }).click()
  await page.getByRole('option', { name: 'Not decided yet' }).click()
  await expect(target).toBeDisabled()
  await expect(form.getByRole('textbox', { name: 'Metric' })).toHaveCount(0)
  await form.getByRole('combobox', { name: 'Decision' }).click()
  await page.getByRole('option', { name: 'Decided by you' }).click()
  await form.getByRole('textbox', { name: 'Verification', exact: true }).fill('Restore drill with the ledger offline')
  await expectAccessible(page, '#design-details')
  await form.getByRole('button', { name: 'Save requirement' }).click()
  await expect(panel.getByText('Target: Recovery time ≤ 15 min')).toBeVisible()

  await panel.getByRole('button', { name: 'Add requirement' }).click()
  await panel.getByRole('textbox', { name: 'Requirement', exact: true }).fill('Retry ledger writes')
  await panel.getByRole('combobox', { name: 'Decision' }).click()
  await page.getByRole('option', { name: 'Not decided yet' }).click()
  await panel.getByRole('button', { name: 'Save requirement' }).click()
  await expect(panel.getByText('Target: Not decided')).toBeVisible()

  const before = await transform(page)
  await (await openSidebar(page, 'Quality')).getByRole('button', { name: 'Layers', exact: true }).click()
  await page.getByRole('menuitemradio', { name: 'Reliability' }).click()
  await expect(page.getByText('Reliability overlay', { exact: true })).toBeVisible()
  const walletChips = node(page, 'Wallet Service').locator('[data-tone]')
  // The example's own patterns on Wallet Service follow the requirements this test adds.
  await expect(walletChips).toHaveText(['Recovery time ≤ 15 min', 'Retry ledger writes · undecided', 'Transactional outbox', 'Timeout', 'Circuit breaker'])
  await expect(walletChips.nth(1)).toHaveAttribute('data-tone', 'open')
  const overlayPanel = page.getByRole('region', { name: 'Reliability' })
  await expect(overlayPanel).toContainText('Restore drill with the ledger offline')
  await expectAccessible(page, '#design-details')

  await page.getByRole('button', { name: 'Hide overlay' }).first().click()
  await expect(page.getByText('Reliability overlay', { exact: true })).toHaveCount(0)
  await expect(node(page, 'Wallet Service').locator('[data-tone]')).toHaveCount(0)
  await expect(node(page, 'Wallet Service')).toHaveClass(/selected/)
  expect(await transform(page)).toBe(before)
  await expect(page.getByRole('button', { name: 'Layers', exact: true })).toBeFocused()
})

test('the security overlay draws an application boundary once a structure exists', async ({ page }) => {
  await openWallet(page)
  await (await openSidebar(page, 'Quality')).getByRole('button', { name: 'Layers', exact: true }).click()
  await page.getByRole('menuitemradio', { name: 'Security' }).click()
  await expect(page.locator('.vue-flow__node-archBoundary')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Security' })).toContainText('Trust boundaries appear once')
  await page.getByRole('button', { name: 'Hide overlay' }).first().click()

  const panel = await openInspectorFor(page, 'Wallet Service')
  await panel.getByRole('button', { name: /^Project structure/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Project structure' })
  await dialog.getByRole('combobox', { name: 'Code organization' }).click()
  await page.getByRole('option', { name: 'Layered' }).click()
  await dialog.getByRole('button', { name: 'Use structure' }).click()
  await (await openSidebar(page, 'Quality')).getByRole('button', { name: 'Layers', exact: true }).click()
  await page.getByRole('menuitemradio', { name: 'Security' }).click()
  await expect(page.locator('.vue-flow__node-archBoundary')).toHaveText('Wallet Service · trust boundary')
})

test('the design review lists open decisions that focus their target and keeps plan export available', async ({ page }) => {
  await openWallet(page)
  const panel = await openInspectorFor(page, 'Fraud Screening')
  await panel.getByRole('tab', { name: 'Technology' }).click()
  await panel.getByRole('button', { name: /^Hosting/ }).click()
  await page.getByRole('dialog', { name: /^Hosting/ }).getByRole('button', { name: 'Mark unresolved' }).click()
  // Clears the selection (a pane click there would land on the selection panel).
  await node(page, 'Fraud Screening').focus()
  await page.keyboard.press('Escape')
  await expect(node(page, 'Fraud Screening')).not.toHaveClass(/selected/)

  await page.getByRole('button', { name: /^(Architecture|Cloud|Pipeline) review/ }).click()
  const review = page.getByRole('region', { name: /^(Architecture|Cloud|Pipeline) review$/ })
  await expect(review.getByText(/^\d+ open decisions?$/)).toBeVisible()
  await expect(page.getByTestId('canvas-hint')).toHaveText(/open decisions?: choose one in the sidebar\.$/)
  await expect(node(page, 'Fraud Screening').locator('[data-tone="open"]')).toHaveText('Hosting · undecided')
  const generate = review.getByRole('button', { name: /^Generate \w+ plan$/ })
  await expect(generate).toBeEnabled()
  await expect(review.getByTestId('review-readiness')).toContainText('Nothing was tested in a running system.')
  await expectAccessible(page, '#design-details')

  await review.getByRole('button', { name: /Hosting · Fraud Screening/ }).click()
  await expect(node(page, 'Fraud Screening')).toHaveClass(/selected/)
  await expect(review).toBeVisible()
})

for (const width of [850, 320]) {
  test(`at ${width} px the popovers become dialogs or in-drawer views, one at a time`, async ({ page }) => {
    await openWallet(page, width)
    await selectPublishEdge(page)
    const edit = page.getByRole('button', { name: 'Edit connection Publish' })
    await edit.click()
    const dialog = page.getByRole('dialog', { name: 'Connection' })
    await expect(dialog).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(edit).toBeFocused()

    await node(page, 'Wallet Service').click({ force: true })
    await openSidebar(page, 'Details')
    const drawer = inspector(page, 'dialog')
    await drawer.getByRole('tab', { name: 'Technology' }).click()
    const hosting = drawer.getByRole('button', { name: /^Hosting/ })
    await hosting.click()
    await expect(drawer.getByRole('heading', { name: 'Choose hosting' })).toBeFocused()
    await expect(page.getByRole('dialog')).toHaveCount(1)
    // Escape leaves the picker but not the drawer.
    await page.keyboard.press('Escape')
    await expect(drawer).toBeVisible()
    await expect(hosting).toBeFocused()
    await hosting.click()
    await drawer.locator('[data-option="local"]').click()
    await expect(hosting).toContainText('Local (Docker Compose)')

    await drawer.getByRole('tab', { name: 'Requirements' }).click()
    await drawer.getByRole('button', { name: 'Add requirement' }).click()
    await drawer.getByRole('textbox', { name: 'Requirement', exact: true }).fill('Keep transfers idempotent')
    await drawer.getByRole('button', { name: 'Save requirement' }).click()
    await expect(drawer.getByText('Keep transfers idempotent')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })
}

// A requirement whose decision was proposed (here, recommended) but never confirmed. The model
// allows a target only on a confirmed requirement, so the proposal carries none.
function proposedLatency(): { name: string } {
  const doc = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../../packages/model/fixtures/readiness/simple-ready.cascade.json'), 'utf8'))
  doc.design.qualityRequirements = [{
    id: 'q-latency',
    attribute: 'performance-scaling',
    scope: { level: 'component', targetId: 'n-orders' },
    requirement: 'Order submission responds quickly under peak load',
    mechanisms: [],
    implementation: [],
    verification: ['Load test at the expected peak'],
    decision: { status: 'proposed', source: 'recommendation' },
  }]
  return doc
}

const latencyRow = (panel: Locator) => panel.getByRole('list', { name: 'Requirements' }).getByRole('listitem').filter({ hasText: 'Order submission' })

async function editLatency(page: Page, panel: Locator): Promise<Locator> {
  await panel.getByRole('button', { name: /^Edit requirement: Order submission/ }).click()
  return panel.getByRole('form', { name: /Edit requirement/ })
}

test('editing a proposed requirement explains the consequence, and keep, save-unresolved and cancel each undo cleanly', async ({ page }) => {
  await importDocument(page, proposedLatency())
  const panel = await openInspectorFor(page, 'Order Service')
  await panel.getByRole('tab', { name: 'Requirements' }).click()
  await panel.locator('[data-attribute="performance-scaling"]').click()
  const row = latencyRow(panel)
  await expect(row).toContainText('Recommended, not confirmed')
  const undo = page.getByRole('button', { name: 'Undo' })

  // The notice follows the selected open state; Cancel changes nothing.
  let form = await editLatency(page, panel)
  const notice = form.getByTestId('proposed-notice')
  await expect(notice).toContainText('This was proposed, not decided by you. Saving it as "Not decided yet" records it as an open decision.')
  await form.getByRole('combobox', { name: 'Decision' }).click()
  await page.getByRole('option', { name: 'Leave to the coding agent' }).click()
  await expect(notice).toContainText('Saving it as "Leave to the coding agent" hands the decision to the agent instead.')
  await expectAccessible(page, '#design-details')
  await form.getByRole('combobox', { name: 'Decision' }).click()
  await page.getByRole('option', { name: 'Not decided yet' }).click()
  await form.getByRole('button', { name: 'Cancel' }).click()
  await expect(row).toContainText('Recommended, not confirmed')

  // Saving as not decided records an open decision; undo restores the proposal.
  form = await editLatency(page, panel)
  await form.getByRole('button', { name: 'Save requirement' }).click()
  await expect(row).toContainText('Not chosen yet')
  await undo.click()
  await expect(row).toContainText('Recommended, not confirmed')

  // Keeping it confirms the proposal; undo returns it to proposed, and the notice comes back.
  form = await editLatency(page, panel)
  await form.getByTestId('proposed-notice').getByRole('button', { name: 'Keep as decided by you' }).click()
  await expect(form.getByTestId('proposed-notice')).toHaveCount(0)
  await expect(form.getByRole('switch', { name: 'Measurable target' })).toBeEnabled()
  await form.getByRole('button', { name: 'Save requirement' }).click()
  await expect(row).toContainText(/Chosen by you|Recommendation accepted by you/)
  await undo.click()
  await expect(row).toContainText('Recommended, not confirmed')
  form = await editLatency(page, panel)
  await expect(form.getByTestId('proposed-notice')).toBeVisible()
})
