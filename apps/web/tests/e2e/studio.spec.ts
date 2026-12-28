import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from './test'
import { hoverCard, openLibrary, openSidebar, showView, viewOption } from './helpers'

// Design studio flows against the static build, with the real engine validating in its worker.
// Components are selected through the Outline view, which lists every component as a button
// regardless of where the canvas is panned, so the tests do not depend on canvas geometry.

const inspector = (page: Page) => page.getByRole('complementary', { name: 'Details' })
const validation = (page: Page) => page.getByRole('region', { name: 'Issues', exact: true })

async function openCheck(page: Page): Promise<void> {
  if (!await validation(page).isVisible()) await page.getByRole('button', { name: /^(Architecture|Cloud|Pipeline) review/ }).click()
}

async function openInspector(page: Page): Promise<void> {
  if (!await inspector(page).isVisible()) await openSidebar(page, 'Details')
}

/** New project opens a blank, unnamed canvas; it is stored once the first component is placed. */
async function createBlankProject(page: Page): Promise<void> {
  await page.goto('/app/new')
  await expect(page.getByRole('heading', { level: 1, name: 'Untitled' })).toBeVisible()
}

async function openTemplate(page: Page, name: string): Promise<void> {
  await page.goto('/templates')
  await page.getByRole('article', { name }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  await openCheck(page)
  await expect(validation(page).getByText('No issues found')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Close panel' }).click()
}

async function chooseOption(scope: Page | Locator, page: Page, label: string, option: string | RegExp): Promise<void> {
  await scope.getByRole('combobox', { name: label }).click()
  await page.getByRole('option', { name: option }).click()
}

async function showOutline(page: Page): Promise<void> {
  await showView(page, 'Outline')
  await expect(page.getByRole('heading', { name: 'Outline' })).toBeVisible()
}

/** Commits a text field: fill, then Enter (fields commit on change). */
async function setText(scope: Locator, label: string, value: string): Promise<void> {
  const field = scope.getByRole('textbox', { name: label, exact: true })
  await field.fill(value)
  await field.press('Enter')
}

/** Adds a component from the palette and renames it; it stays selected. */
async function addComponent(page: Page, kind: string, name: string): Promise<void> {
  const palette = page.getByRole('complementary', { name: 'Components' })
  if (!await palette.isVisible()) await openLibrary(page)
  await palette.getByRole('button', { name: new RegExp(`^Add ${kind} `) }).click()
  await openInspector(page)
  await setText(inspector(page), 'Name', name)
  await expect(inspector(page).getByRole('heading', { level: 2, name })).toBeVisible()
}

async function select(page: Page, name: string): Promise<void> {
  await page.getByRole('list', { name: 'Components' }).getByRole('button', { name, exact: true }).click()
  await openInspector(page)
  await expect(inspector(page).getByRole('heading', { level: 2, name })).toBeVisible()
}

async function connectSelected(page: Page, target: string): Promise<void> {
  await page.keyboard.press('c')
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: target, exact: true }).click()
  await expect(dialog).toBeHidden()
}

async function connect(page: Page, source: string, target: string): Promise<void> {
  await select(page, source)
  await connectSelected(page, target)
}

async function operationsTab(page: Page): Promise<Locator> {
  await inspector(page).getByRole('tab', { name: 'Operations' }).click()
  return inspector(page)
}

async function addStep(page: Page, operation: string, step: string | RegExp): Promise<void> {
  const card = inspector(page).getByRole('article', { name: `Operation ${operation}` })
  await chooseOption(card, page, 'Add step', step)
}

test('the e-commerce architecture can be built from a blank project and validates clean', async ({ page }) => {
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 1600, height: 1000 })
  await createBlankProject(page)
  await showOutline(page)

  await addComponent(page, 'Traffic source', 'Shoppers')
  await addComponent(page, 'API gateway', 'API Gateway')
  await addComponent(page, 'Service', 'Order Service')
  await addComponent(page, 'Database', 'Orders DB')
  await addComponent(page, 'Cache', 'Order Cache')
  await addComponent(page, 'Message broker', 'Message Broker')
  await addComponent(page, 'Service', 'Payment Service')
  await addComponent(page, 'Database', 'Payments DB')
  await addComponent(page, 'External API', 'Payment Provider')
  await addComponent(page, 'Service', 'Inventory Service')
  await addComponent(page, 'Database', 'Inventory DB')

  // The broker carries order events and payment results on separate topics.
  await select(page, 'Message Broker')
  await setText(inspector(page), 'Channel name', 'orders.placed')
  await inspector(page).getByRole('button', { name: 'Add channel' }).click()
  await setText(inspector(page).getByRole('article', { name: 'Channel channel' }), 'Channel name', 'payments.completed')

  await connect(page, 'Shoppers', 'API Gateway')
  await connect(page, 'API Gateway', 'Order Service')
  await connect(page, 'Order Service', 'Orders DB')
  await connect(page, 'Order Service', 'Order Cache')
  await connect(page, 'Order Service', 'Message Broker')
  await connect(page, 'Message Broker', 'Payment Service')
  await connect(page, 'Message Broker', 'Inventory Service')
  await connect(page, 'Payment Service', 'Payment Provider')
  await connect(page, 'Payment Service', 'Payments DB')
  await connect(page, 'Payment Service', 'Message Broker')
  // A new publish connection takes the first channel this service does not use yet.
  await expect(inspector(page).getByRole('combobox', { name: 'Channel' })).toContainText('orders.placed')
  await chooseOption(inspector(page), page, 'Channel', /^payments\.completed/)
  await connect(page, 'Inventory Service', 'Inventory DB')

  // Order Service: PlaceOrder writes the order and publishes it through the outbox; GetOrder reads through the cache.
  await select(page, 'Order Service')
  let tab = await operationsTab(page)
  await tab.getByRole('button', { name: 'Add HTTP operation' }).click()
  let card = tab.getByRole('article', { name: 'Operation Operation' })
  await setText(card, 'Operation name', 'PlaceOrder')
  card = tab.getByRole('article', { name: 'Operation PlaceOrder' })
  await setText(card, 'Path', '/orders')
  await addStep(page, 'PlaceOrder', 'Write to Orders DB')
  await addStep(page, 'PlaceOrder', 'Publish to orders.placed')
  await expect(card.getByRole('combobox', { name: 'Delivery' })).toContainText('Transactional outbox')

  await tab.getByRole('button', { name: 'Add HTTP operation' }).click()
  card = tab.getByRole('article', { name: 'Operation Operation' })
  await setText(card, 'Operation name', 'GetOrder')
  card = tab.getByRole('article', { name: 'Operation GetOrder' })
  await chooseOption(card, page, 'Method', 'GET')
  await setText(card, 'Path', '/orders/{orderId}')
  await addStep(page, 'GetOrder', 'Get from Order Cache')
  await addStep(page, 'GetOrder', 'Read from Orders DB')
  await addStep(page, 'GetOrder', 'Set in Order Cache')

  await select(page, 'Shoppers')
  await chooseOption(inspector(page), page, 'Calls operation', 'Order Service.PlaceOrder')

  await select(page, 'Payment Service')
  tab = await operationsTab(page)
  await tab.getByRole('button', { name: 'Add message handler' }).click()
  await addStep(page, 'HandleOrdersPlaced', 'Call Payment Provider')
  await addStep(page, 'HandleOrdersPlaced', 'Write to Payments DB')
  await addStep(page, 'HandleOrdersPlaced', 'Publish to payments.completed')

  await select(page, 'Inventory Service')
  tab = await operationsTab(page)
  await tab.getByRole('button', { name: 'Add message handler' }).click()
  await addStep(page, 'HandleOrdersPlaced', 'Write to Inventory DB')

  // A blank canvas starts with no style; it is chosen in the project's Details, which the
  // sidebar's Details tab shows while nothing is selected. Back on the canvas, each Escape closes
  // a docked panel first; the one after the last panel clears the selection.
  await showView(page, 'Canvas')
  await expect(async () => {
    await page.keyboard.press('Escape')
    await expect(page.locator('.vue-flow__node.selected')).toHaveCount(0, { timeout: 500 })
  }).toPass({ timeout: 10_000 })
  await openSidebar(page, 'Details')
  await inspector(page).getByRole('combobox', { name: 'Style' }).click()
  await page.getByRole('option', { name: 'Event-driven', exact: true }).click()
  await expect(inspector(page).getByTestId('style-provenance')).toHaveText('Chosen by you')

  await openCheck(page)
  await expect(validation(page).getByText('No issues found')).toBeVisible({ timeout: 30_000 })

  // Everything was autosaved: after a reload the same architecture opens and still validates clean.
  await expect(page.getByRole('status').filter({ hasText: /^\s*Saved/ })).toBeVisible()
  await page.reload()
  await openCheck(page)
  await expect(validation(page).getByText('No issues found')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.vue-flow__node-arch')).toHaveCount(11)
  await expect(page.locator('.vue-flow__edge')).toHaveCount(11)
})

test('a reversed connection drawn on the canvas is flipped with a message, and drawing it again is refused with the reason', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await openTemplate(page, 'E-commerce Platform')
  const database = page.locator('.vue-flow__node-arch').filter({ hasText: 'Orders DB' })
  const service = page.locator('.vue-flow__node-arch').filter({ hasText: 'Inventory Service' })
  const drawFromDatabase = async () => {
    await hoverCard(database)
    // The handle is a strip on the card edge; its target extends outward, so press just outside.
    const handle = await database.locator('.vue-flow__handle-right').boundingBox()
    const target = await service.boundingBox()
    await page.mouse.move(handle!.x + 6, handle!.y + handle!.height / 2)
    await page.mouse.down()
    await page.mouse.move(target!.x + target!.width / 2, target!.y + target!.height / 2, { steps: 12 })
    await page.mouse.up()
  }

  await drawFromDatabase()
  await expect(page.getByText('Connected Inventory Service → Orders DB (SQL), in the allowed direction.').first()).toBeVisible()
  await expect(page.locator('.vue-flow__edge')).toHaveCount(14)
  await expect(page.locator('.vue-flow__edge[aria-label="SQL connection from Inventory Service to Orders DB"]')).toHaveCount(1)

  // The new connection is selected, and a selected connection's end can be dragged to move it;
  // clearing the selection makes the next drag start a new connection.
  await page.keyboard.press('Escape')
  await drawFromDatabase()
  await expect(page.getByText('Already connected: Inventory Service → Orders DB (SQL).').first()).toBeVisible()
  await expect(page.locator('.vue-flow__edge')).toHaveCount(14)
})

test('components can be connected with the keyboard alone, and invalid targets say why', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await createBlankProject(page)
  await showOutline(page)
  await addComponent(page, 'Service', 'Orders')
  await addComponent(page, 'Database', 'Orders DB')
  await addComponent(page, 'Traffic source', 'Clients')

  const orders = page.getByRole('list', { name: 'Components' }).getByRole('button', { name: 'Orders', exact: true })
  await orders.focus()
  await page.keyboard.press('Enter')
  await expect(inspector(page).getByRole('heading', { level: 2, name: 'Orders' })).toBeVisible()
  await orders.focus()
  await page.keyboard.press('c')

  const dialog = page.getByRole('dialog', { name: 'Connect Orders to…' })
  await expect(dialog).toBeVisible()
  const clients = dialog.getByRole('button', { name: 'Clients', exact: true })
  await expect(clients).toBeDisabled()
  await expect(clients).toHaveAccessibleDescription('A service cannot connect to a traffic source.')
  const database = dialog.getByRole('button', { name: 'Orders DB', exact: true })
  await database.focus()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeHidden()
  await expect(inspector(page).getByRole('heading', { level: 2, name: 'Orders → Orders DB' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Connections from Orders' })).toContainText('SQL → Orders DB')
})

test('undo and redo restore exact states, including through the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await createBlankProject(page)
  await showOutline(page)
  await addComponent(page, 'Service', 'Billing')
  const components = page.getByRole('list', { name: 'Components' })
  await expect(components.getByRole('button', { name: 'Billing', exact: true })).toBeVisible()

  const undo = page.getByRole('button', { name: 'Undo' })
  await undo.click()
  await expect(components.getByRole('button', { name: 'Service', exact: true })).toBeVisible()
  await undo.click()
  await expect(components.getByRole('listitem')).toHaveCount(0)
  await expect(undo).toBeDisabled()

  await page.locator('body').click({ position: { x: 5, y: 5 } })
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Shift+z' : 'Control+Shift+z')
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Shift+z' : 'Control+Shift+z')
  await expect(components.getByRole('button', { name: 'Billing', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Redo' })).toBeDisabled()
})

test('validation issues can be revealed and fixed with an undoable command', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await openTemplate(page, 'E-commerce Platform')
  await showOutline(page)
  await select(page, 'Payment Service')
  await inspector(page).getByRole('tab', { name: 'Resilience' }).click()
  await inspector(page).getByRole('switch', { name: 'Circuit breaker' }).click()

  await openCheck(page)
  const issue = validation(page).locator('[data-code="CAS-P007"]')
  await expect(issue).toContainText('Payment Service calls Payment Provider without a circuit breaker.')
  await expect(issue).toContainText('No circuit breaker on external call.')
  const why = issue.getByRole('button', { name: 'Why it matters' })
  await expect(why).toHaveAttribute('aria-expanded', 'false')
  await why.click()
  await expect(why).toHaveAttribute('aria-expanded', 'true')
  await expect(issue).toContainText('Third-party APIs fail outside your control.')
  await expect(issue).toContainText(/Blocks the plan package:\s*No/)
  await expect(issue).toContainText(/Blocks simulation runs:\s*No/)
  await issue.getByRole('button', { name: /^Show:/ }).click()
  await expect(page.getByRole('list', { name: 'Components' }).getByRole('button', { name: 'Payment Service', exact: true })).toHaveAttribute('aria-current', 'true')
  // The docked review stays open while its items are followed, so the next one is a click away.
  await expect(validation(page)).toBeVisible()
  await issue.getByRole('button', { name: 'Enable circuit breaker' }).click()
  await expect(validation(page).getByText('No issues found')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(validation(page).locator('[data-code="CAS-P007"]')).toBeVisible()
})

test('the design studio has no WCAG 2.2 AA violations', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await openTemplate(page, 'E-commerce Platform')
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(results.violations.map(v => `${v.id} (${v.impact}): ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([])
})

test('an expanded validation explanation has no WCAG 2.2 AA violations and opens from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await openTemplate(page, 'E-commerce Platform')
  await showOutline(page)
  await select(page, 'Payment Service')
  await inspector(page).getByRole('tab', { name: 'Resilience' }).click()
  await inspector(page).getByRole('switch', { name: 'Circuit breaker' }).click()

  await openCheck(page)
  const issue = validation(page).locator('[data-code="CAS-P007"]')
  const why = issue.getByRole('button', { name: 'Why it matters' })
  await why.focus()
  await page.keyboard.press('Enter')
  await expect(why).toHaveAttribute('aria-expanded', 'true')
  await expect(issue).toContainText('Third-party APIs fail outside your control.')

  const results = await new AxeBuilder({ page })
    .include('[data-code="CAS-P007"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(results.violations.map(v => `${v.id} (${v.impact}): ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([])

  await page.keyboard.press('Space')
  await expect(why).toHaveAttribute('aria-expanded', 'false')
})

test('the minimap is off by default and its choice is remembered', async ({ page }) => {
  await openTemplate(page, 'E-commerce Platform')
  const minimap = page.getByRole('img', { name: 'Minimap' })
  await expect(minimap).toHaveCount(0)

  await viewOption(page, 'Show minimap')
  await expect(minimap).toBeVisible()

  await page.reload()
  await expect(minimap).toBeVisible()
  await viewOption(page, 'Hide minimap')
  await expect(minimap).toHaveCount(0)
})

test('advanced settings start collapsed and remember their state, and default values are labelled', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await createBlankProject(page)
  const palette = page.getByRole('complementary', { name: 'Components' })
  await openLibrary(page)
  await expect(palette).toContainText('Holds messages so services can work independently')

  await addComponent(page, 'Service', 'Orders')
  const panel = inspector(page)
  const replicasRow = panel.getByRole('spinbutton', { name: 'Replicas' }).locator('xpath=ancestor::div[contains(@class, "grid-cols")][1]')
  await expect(replicasRow.getByText('Default', { exact: true })).toBeVisible()

  // Capacity and simulation numbers are collapsed until asked for.
  await expect(panel.getByRole('spinbutton', { name: 'Concurrency (per replica)' })).toBeHidden()
  await expect(panel.getByRole('spinbutton', { name: /^Failure probability/ })).toBeHidden()
  await panel.getByRole('button', { name: 'Advanced: capacity' }).click()
  await expect(panel.getByRole('spinbutton', { name: 'Concurrency (per replica)' })).toBeVisible()

  // Changing a value removes its Default label; the help explains the field to assistive technology.
  const replicas = panel.getByRole('spinbutton', { name: 'Replicas' })
  await replicas.fill('3')
  await replicas.press('Enter')
  await expect(replicasRow.getByText('Default', { exact: true })).toHaveCount(0)
  await expect(replicas).toHaveAccessibleDescription(/How many copies of this component run/)

  // The open group stays open for the next component and after a reload; the closed one stays closed.
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Untitled' })).toBeVisible()
  await addComponent(page, 'Worker', 'Mailer')
  await expect(inspector(page).getByRole('spinbutton', { name: 'Concurrency (per replica)' })).toBeVisible()
  await expect(inspector(page).getByRole('spinbutton', { name: /^Failure probability/ })).toBeHidden()

  await inspector(page).getByRole('tab', { name: 'Resilience' }).click()
  await expect(inspector(page).getByRole('switch', { name: 'Circuit breaker' })).toBeVisible()
  await expect(inspector(page).getByRole('spinbutton', { name: 'Break duration' })).toBeHidden()
  await expect(inspector(page).getByRole('button', { name: 'Advanced: circuit breaker thresholds' })).toBeVisible()
})

test('a broker channel keeps capacity and delivery limits in a collapsed group and labels its defaults', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await createBlankProject(page)
  await addComponent(page, 'Message broker', 'Events Broker')
  const channel = inspector(page).getByRole('article', { name: 'Channel events' })
  const rowOf = (control: Locator) => control.locator('xpath=ancestor::div[contains(@class, "grid-cols")][1]')
  const defaultTag = (control: Locator) => rowOf(control).getByText('Default', { exact: true })

  // Type and the dead-letter queue are visible and start at their defaults; the limits are collapsed.
  const type = channel.getByRole('combobox', { name: 'Type' })
  const deadLetter = channel.getByRole('switch', { name: 'Dead-letter queue' })
  await expect(defaultTag(type)).toBeVisible()
  await expect(defaultTag(deadLetter)).toBeVisible()
  await expect(channel.getByRole('spinbutton', { name: /^Capacity/ })).toBeHidden()
  await expect(channel.getByRole('spinbutton', { name: 'Max deliveries' })).toBeHidden()

  await channel.getByRole('button', { name: 'Advanced: capacity and delivery' }).click()
  const capacity = channel.getByRole('spinbutton', { name: /^Capacity/ })
  const maxDeliveries = channel.getByRole('spinbutton', { name: 'Max deliveries' })
  await expect(capacity).toBeVisible()
  await expect(defaultTag(capacity)).toBeVisible()
  await expect(defaultTag(maxDeliveries)).toBeVisible()
  await expect(maxDeliveries).toHaveAccessibleDescription(/moved to the dead-letter queue/)

  // Changing a value drops only that field's Default label.
  await capacity.fill('500')
  await capacity.press('Enter')
  await expect(defaultTag(capacity)).toHaveCount(0)
  await expect(defaultTag(maxDeliveries)).toBeVisible()
  await deadLetter.click()
  await expect(defaultTag(deadLetter)).toHaveCount(0)
  await expect(defaultTag(type)).toBeVisible()
})

test('the ? shortcut sheet opens on the Design page, Enter leaves it open, and Escape closes it', async ({ page }) => {
  await openTemplate(page, 'Digital Wallet')
  const url = page.url()
  await page.keyboard.press('?')
  const sheet = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
  await expect(sheet).toBeVisible()
  await expect(sheet).toBeFocused()

  // Focus starts on the sheet itself, so Enter does not switch its view.
  await page.keyboard.press('Enter')
  await expect(sheet).toBeVisible()
  expect(page.url()).toBe(url)

  // The page's own Escape binding (clear selection) must not take the key from the dialog.
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  expect(page.url()).toBe(url)
})
