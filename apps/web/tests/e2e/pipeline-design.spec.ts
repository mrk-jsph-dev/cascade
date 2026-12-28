import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from './test'
import { card, chooseCloud, fitCanvas, fromMore, importDocument, openCloud, openPipeline, openSidebar, settleToasts, showView, tools, unfold } from './helpers'

// The pipeline page: designing stages, their steps, order and triggers on their own or from an
// architecture, against the static build with the real engine.
const REPO = resolve(import.meta.dirname, '../../../..')
const read = (name: string) => JSON.parse(readFileSync(join(REPO, `packages/model/fixtures/readiness/${name}.cascade.json`), 'utf8'))
const cards = (page: Page) => page.locator('.vue-flow__node-arch')
const edges = (page: Page) => page.locator('.vue-flow__edge')
const undo = (page: Page) => page.getByRole('button', { name: /^Undo/ }).first()

async function startPipeline(page: Page): Promise<void> {
  await page.goto('/app')
  await page.getByRole('button', { name: 'New project' }).click()
  await page.getByRole('menuitem', { name: /^Pipeline/ }).click()
  await expect(page.getByTestId('pipeline-empty')).toBeVisible()
}

/** Picks an entry of the rail's Add list by what is typed. */
async function choose(page: Page, text: string): Promise<void> {
  await tools(page).getByRole('button', { name: 'Add stage or step', exact: true }).click()
  const search = page.getByTestId('pipeline-picker').getByRole('combobox', { name: 'Search stages and steps' })
  await expect(search).toBeFocused()
  await search.fill(text)
  await expect(page.getByTestId('pipeline-picker').getByRole('option').first()).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('pipeline-picker')).toBeHidden()
}

async function exported(page: Page): Promise<{ path: string, doc: ReturnType<typeof read> }> {
  const download = page.waitForEvent('download')
  await fromMore(page, 'Export project')
  const path = join(mkdtempSync(join(tmpdir(), 'cascade-pipeline-')), 'pipeline.cascade.json')
  await (await download).saveAs(path)
  return { path, doc: JSON.parse(readFileSync(path, 'utf8')) }
}

async function expectAccessible(page: Page): Promise<void> {
  // A popover sampled while it fades in reports contrast it does not have once shown.
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity).length)).toBe(0)
  await settleToasts(page)
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([])
}

/** Drags an entry of the open library to a point of the window, as the browser would. */
async function dragFromLibrary(page: Page, label: string, to: { x: number, y: number }): Promise<void> {
  const entry = page.locator('#design-library').getByRole('option', { name: new RegExp(`^${label}`) }).first()
  await entry.scrollIntoViewIfNeeded()
  const data = await page.evaluateHandle(() => new DataTransfer())
  await entry.dispatchEvent('dragstart', { dataTransfer: data })
  const point = { clientX: to.x, clientY: to.y, dataTransfer: data }
  const target = page.locator('.studio-canvas')
  await target.dispatchEvent('dragover', point)
  await target.dispatchEvent('drop', point)
}

test('stages the page leaves out are named, and Show puts them back in one step', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('pipeline-only'))
  const details = await openSidebar(page, 'Details')
  const hidden = details.getByTestId('hidden-stages')
  await expect(hidden).toContainText('2 stages are not on this page: Ship, Tell the team. The plan still has them.')
  await expectAccessible(page)
  await hidden.getByRole('button', { name: 'Show them' }).click()
  await expect(cards(page)).toHaveCount(3)
  await expect(hidden).toHaveCount(0)
  await undo(page).click()
  await expect(cards(page)).toHaveCount(1)
  await expect(hidden).toBeVisible()

  // With nothing left on the page, the card that welcomes to an empty one says it too.
  await card(page, 'Build').click()
  await details.getByRole('button', { name: 'Remove from this page' }).click()
  await page.getByTestId('pipeline-empty').getByRole('button', { name: 'Show them' }).click()
  await expect(cards(page)).toHaveCount(3)
})

test.describe('starting with the pipeline', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
  })

  test('a suggestion becomes a pipeline with triggers, conditions and own steps, and the plan has it', async ({ page }) => {
    test.setTimeout(240_000)
    await startPipeline(page)
    await page.getByTestId('pipeline-empty').getByRole('combobox', { name: 'Language of the code' }).click()
    await page.getByRole('option', { name: 'Python', exact: true }).click()
    await page.getByTestId('suggest-pipeline').click()
    await expect(cards(page)).toHaveCount(4)
    await expect(edges(page)).toHaveCount(4)
    await undo(page).click()
    await expect(page.getByTestId('pipeline-empty')).toBeVisible()
    await page.getByRole('button', { name: /^Redo/ }).first().click()
    await expect(cards(page)).toHaveCount(4)

    const details = await openSidebar(page, 'Details')
    await details.getByRole('combobox', { name: 'Platform' }).click()
    await page.getByRole('option', { name: 'GitHub Actions', exact: true }).click()
    await unfold(page, 'What starts it')
    await details.locator('[data-trigger="change-proposed"] input').first().check()
    await details.locator('[data-trigger="branch-updated"] input').first().check()
    const branches = details.getByRole('textbox', { name: 'Branches', exact: true })
    await expect(branches).toHaveValue('main')
    await branches.fill('main; rm -rf')
    await branches.press('Enter')
    await expect(details.getByRole('alert')).toContainText('is not a name this can use')
    await branches.fill('main, release/**')
    await branches.press('Enter')
    await expect(details.getByRole('alert')).toHaveCount(0)
    await details.getByTestId('add-environment').click()

    await card(page, 'Deploy').click()
    await details.getByRole('combobox', { name: 'Environment' }).click()
    await page.getByRole('option', { name: 'Development', exact: true }).click()
    await details.getByRole('checkbox', { name: 'Change proposed' }).uncheck()
    await expect(details.getByRole('checkbox', { name: 'Branch updated' })).toBeDisabled()
    await details.getByRole('combobox', { name: 'Condition' }).click()
    await page.getByRole('option', { name: 'Always, even after a failure' }).click()
    await expect(card(page, 'Deploy')).toContainText('Always · Development · 2 steps')

    // With a stage selected, what is chosen in Add becomes its step.
    await choose(page, 'custom command')
    await expect(cards(page)).toHaveCount(4)
    await expect(details.locator('[data-step="run"]')).toContainText('Type the command')
    await details.locator('[data-step="run"]').getByRole('button').first().click()
    const command = details.getByRole('textbox', { name: 'Command' })
    await command.fill('./deploy.sh')
    await command.press('Enter')
    await expect(details.locator('[data-step="run"]')).not.toContainText('Type the command')
    await details.getByTestId('add-step').click()
    await page.getByRole('combobox', { name: 'Search steps' }).fill('Call the service desk')
    await page.keyboard.press('Enter')
    await expect(details.locator('[data-step="other"]').last()).toContainText('Call the service desk')
    await expectAccessible(page)

    const { path, doc } = await exported(page)
    expect(doc.pages.map((p: { kind: string }) => p.kind)).toEqual(['pipeline'])
    expect(doc.design.delivery.pipeline).toMatchObject({
      platform: 'github-actions',
      triggers: [{ kind: 'change-proposed' }, { kind: 'branch-updated', branches: ['main', 'release/**'] }],
    })
    expect(doc.design.delivery.pipeline.stages.at(-1)).toMatchObject({ runsOn: ['branch-updated'], runWhen: 'always' })

    // The browser and the CLI write the same archive, workflow included.
    await page.getByTestId('generate-plan').click()
    const plan = page.getByRole('dialog', { name: /^Generate \w+ plan$/ })
    await expect(plan.getByTestId('plan-file-name')).toBeVisible({ timeout: 60_000 })
    const files = plan.getByRole('list', { name: 'Files in the ZIP' })
    await expect(files).toContainText('pipeline.md')
    await expect(files).toContainText('pipeline.svg')
    await plan.getByRole('checkbox', { name: 'Pipeline workflow' }).check()
    await expect(files).toContainText('reference/github-workflows/delivery.yml')
    const download = page.waitForEvent('download')
    await plan.getByRole('button', { name: 'Generate ZIP' }).click()
    const zip = `${path}.browser.zip`
    await (await download).saveAs(zip)
    const native = `${path}.native.zip`
    execFileSync('dotnet', ['run', '--project', join(REPO, 'engine/src/Cascade.Cli'), '-c', 'Release', '--', 'plan', path, '--out', native, '--include', 'pipeline'], { stdio: 'pipe' })
    const hash = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex')
    expect(hash(zip)).toBe(hash(native))
  })

  test('stages are placed, connected and reconnected; a loop is refused with the reason', async ({ page }) => {
    await startPipeline(page)
    for (const [text, x] of [['build', 500], ['test', 850], ['deploy', 1200]] as const) {
      await choose(page, text)
      await expect(page.getByTestId('placement-banner')).toContainText('click a stage to add it there')
      await page.mouse.click(x, 400)
      await page.mouse.click(700, 700)
    }
    await expect(cards(page)).toHaveCount(3)
    await tools(page).getByRole('button', { name: 'Connect mode' }).click()
    for (const name of ['Build', 'Test', 'Test', 'Deploy']) await card(page, name).click()
    await expect(edges(page)).toHaveCount(2)
    await card(page, 'Deploy').click()
    await card(page, 'Build').click()
    await expect(page.getByText('Deploy already waits for Build, so Build cannot wait for Deploy as well.').first()).toBeVisible()
    await expect(edges(page)).toHaveCount(2)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')

    const details = await openSidebar(page, 'Details')
    await edges(page).last().focus()
    await page.keyboard.press('Enter')
    await expect(details).toContainText('Deploy waits for Test.')
    await details.getByRole('combobox', { name: 'First' }).click()
    await page.getByRole('option', { name: 'Build', exact: true }).click()
    await expect(details).toContainText('Deploy waits for Build.')
    await details.getByRole('button', { name: 'Delete arrow' }).click()
    await expect(edges(page)).toHaveCount(1)
  })

  test('a practice dropped on a stage becomes its step, and on the canvas a stage', async ({ page }) => {
    await startPipeline(page)
    await page.getByTestId('suggest-pipeline').click()
    await expect(cards(page)).toHaveCount(4)
    await showView(page, 'Outline')
    await page.keyboard.press('/')
    await expect(page.locator('#design-library')).toBeVisible()
    await showView(page, 'Canvas')
    await fitCanvas(page)
    const scan = (await card(page, 'Scan').boundingBox())!
    await dragFromLibrary(page, 'Scan for secrets', { x: scan.x + scan.width / 2, y: scan.y + scan.height / 2 })
    await expect(card(page, 'Scan')).toContainText('4 steps')
    await expect(cards(page)).toHaveCount(4)
    await dragFromLibrary(page, 'Notify the team', { x: scan.x, y: scan.y + 200 })
    await expect(cards(page)).toHaveCount(5)
    await expect(card(page, 'Notify the team')).toContainText('1 step')
    // A stage never goes into another one.
    await dragFromLibrary(page, 'Custom', { x: scan.x + scan.width / 2, y: scan.y + scan.height / 2 })
    await expect(cards(page)).toHaveCount(6)
  })

  test('works with the keyboard alone', async ({ page }) => {
    await startPipeline(page)
    await page.keyboard.press('/')
    const search = page.getByTestId('pipeline-search').getByRole('combobox')
    await expect(search).toBeFocused()
    await search.fill('build')
    await expect(page.getByRole('option', { name: /^Build/ }).first()).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(card(page, 'Build')).toBeFocused()
    // With the stage selected, the same search adds a step to it.
    await page.keyboard.press('/')
    await expect(page.getByTestId('steps-into')).toContainText('Steps go into Build')
    await search.fill('coverage')
    await page.keyboard.press('Enter')
    await expect(card(page, 'Build')).toBeFocused()
    await expect(card(page, 'Build')).toContainText('4 steps')
    await page.keyboard.press('F2')
    await expect(page.locator('.studio-canvas input').or(page.locator('[data-stage-name] input')).first()).toBeFocused()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type('Compile')
    await page.keyboard.press('Enter')
    await expect(card(page, 'Compile')).toBeVisible()
    await page.keyboard.press('ControlOrMeta+d')
    await expect(card(page, 'Compile copy')).toBeVisible()
    await page.keyboard.press('Delete')
    await expect(cards(page)).toHaveCount(1)
  })
})

test('an existing design opens its pipeline as a page, laid out, as one step to undo', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const doc = read('delivery')
  const { stages } = doc.design.delivery.pipeline
  await importDocument(page, doc)
  await openPipeline(page)
  await expect(cards(page)).toHaveCount(stages.length)
  await page.reload()
  await openPipeline(page)
  await expect(cards(page)).toHaveCount(stages.length)
  expect((await exported(page)).doc.pages.filter((p: { kind: string }) => p.kind === 'pipeline')).toHaveLength(1)

  // The cloud is chosen on its own page, and the sign-in steps follow it.
  const details = await openSidebar(page, 'Details')
  await details.getByRole('button', { name: 'Open Cloud design' }).click()
  await expect(details.getByRole('combobox', { name: 'Main cloud' })).toBeVisible()
  await chooseCloud(page, 'Google Cloud')
  await details.getByRole('button', { name: 'Open pipeline' }).click()
  await card(page, 'Deploy to Development').click()
  await expect(details.locator('[data-step="gcp-login"]')).toBeVisible()
  await expect(details.locator('[data-step="deploy-infrastructure"]')).toHaveCount(0)
})

test('an approval is set on the environment, and a stage without one is told why not', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('delivery'))
  await openPipeline(page)
  await card(page, 'Build').click()
  await choose(page, 'manual approval')
  await expect(page.getByText(/Choose the environment Build deploys to first/).first()).toBeVisible()
  await card(page, 'Deploy to Development').click()
  await choose(page, 'manual approval')
  const details = await openSidebar(page, 'Details')
  await details.getByRole('button', { name: 'Whole pipeline' }).click()
  await unfold(page, 'Environments')
  await expect(details.getByRole('combobox', { name: 'Deploys' }).first()).toHaveText('Manual approval')
  await expect(details.getByText(/GitHub asks for an approval only when/)).toBeVisible()
})

test('a drawn arrow is attached to stages without a pointer', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const doc = JSON.parse(readFileSync(join(REPO, 'packages/model/fixtures/delivery/pipeline-azure.cascade.json'), 'utf8'))
  const arrow = doc.pages.flatMap((p: { annotations: { shape: string, id: string }[] }) => p.annotations).find((a: { shape: string }) => a.shape === 'arrow')
  await importDocument(page, doc)
  await openPipeline(page)
  await fitCanvas(page)
  await page.locator('.vue-flow__node-annotation').filter({ has: page.locator('[data-shape="arrow"]') }).focus()
  await page.keyboard.press('Enter')
  const details = await openSidebar(page, 'Details')
  await expect(details.getByRole('combobox', { name: 'Points to' })).toHaveText('Stage: Deploy to Production')
  await details.getByRole('combobox', { name: 'Points to' }).click()
  await page.getByRole('option', { name: 'Stage: Roll back', exact: true }).click()
  await expect(details.getByRole('combobox', { name: 'Points to' })).toHaveText('Stage: Roll back')
  const saved = (await exported(page)).doc.pages.flatMap((p: { annotations: { id: string }[] }) => p.annotations).find((a: { id: string }) => a.id === arrow.id)
  expect(saved.end).toEqual({ kind: 'stage', id: 'st-back' })
})

test('another platform is recorded in own words, and no file is offered for it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('delivery'))
  await openPipeline(page)
  const details = await openSidebar(page, 'Details')
  await details.getByRole('combobox', { name: 'Platform' }).click()
  await page.getByRole('option', { name: 'Other, in your own words', exact: true }).click()
  await details.getByRole('textbox', { name: 'Platform name' }).fill('Our build server')
  await details.getByRole('textbox', { name: 'Platform name' }).press('Enter')
  await page.getByTestId('generate-plan').click()
  const plan = page.getByRole('dialog', { name: /^Generate \w+ plan$/ })
  await expect(plan.getByTestId('plan-file-name')).toBeVisible({ timeout: 60_000 })
  await expect(plan.getByRole('checkbox', { name: 'Pipeline workflow' })).toBeDisabled()
})

test('without the catalog, only a custom stage can be added, and the reason is given', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  // The engine's worker fails to start. WebKit does not let a test block requests made inside a worker.
  await page.addInitScript(() => {
    window.Worker = class extends Worker {
      constructor(_url: string | URL, options?: WorkerOptions) { super('/missing-worker.js', options) }
    }
  })
  await startPipeline(page)
  await expect(page.getByTestId('suggest-pipeline')).toHaveAccessibleDescription('The technology catalog did not load. Reload the page to try again.', { timeout: 60_000 })
  await tools(page).getByRole('button', { name: 'Add stage or step', exact: true }).click()
  await expect(page.getByTestId('pipeline-picker').getByRole('option')).toHaveCount(1)
  await page.keyboard.press('Enter')
  await page.mouse.click(700, 700)
  await expect(card(page, 'Custom')).toContainText('No steps yet')
})

for (const width of [1440, 850, 320] as const) {
  test(`the outline, a stage and the pipeline fit and are accessible at ${width} px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 })
    const doc = read('java-services')
    await importDocument(page, doc)
    await openPipeline(page)
    if (await page.getByTestId('pipeline-empty').count()) await page.getByTestId('suggest-pipeline').click()
    await expect(cards(page).first()).toBeVisible()
    await fitCanvas(page)
    await page.screenshot({ path: info.outputPath(`pipeline-${width}.png`) })
    await expectAccessible(page)
    await showView(page, 'Outline')
    await page.getByRole('list', { name: 'Stages' }).getByRole('button', { name: 'Build', exact: true }).click()
    const details = await openSidebar(page, 'Details')
    const build = details.locator('[data-step="build"]')
    await build.getByRole('button').first().click()
    // The setup step follows the build step's tool, or the job would lack that tool.
    await build.getByRole('combobox', { name: 'Tool' }).click()
    await page.getByRole('option', { name: 'Java · Gradle' }).click()
    await expect(details.locator('[data-step="setup-runtime"]')).toContainText('Set up runtime (Java, Gradle)')
    await page.screenshot({ path: info.outputPath(`stage-${width}.png`) })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    expect(await details.evaluate(el => [...el.querySelectorAll('*')].filter(c => c.getBoundingClientRect().right > el.getBoundingClientRect().right + 1).length)).toBe(0)
    await expectAccessible(page)
    await details.getByRole('button', { name: 'Whole pipeline' }).click()
    await expect(details.getByText('What starts it')).toBeVisible()
    await expectAccessible(page)
  })
}

test.describe('by touch', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })
  test('a stage is placed and gets a step by tapping', async ({ page }) => {
    await startPipeline(page)
    await tools(page).getByRole('button', { name: 'Add stage or step', exact: true }).tap()
    await page.getByTestId('pipeline-picker').getByRole('option', { name: /^Build/ }).first().tap()
    await page.touchscreen.tap(195, 300)
    await expect(cards(page)).toHaveCount(1)
    await tools(page).getByRole('button', { name: 'Add stage or step', exact: true }).tap()
    await page.getByTestId('pipeline-picker').getByRole('combobox').fill('coverage')
    await page.getByTestId('pipeline-picker').getByRole('option').first().tap()
    await expect(card(page, 'Build')).toContainText('4 steps')
  })
})

test('is saved in this browser and reopened offline', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright serves pages offline through a service worker only in Chromium.')
  await page.setViewportSize({ width: 1440, height: 900 })
  await startPipeline(page)
  await page.getByTestId('suggest-pipeline').click()
  await expect(page).not.toHaveURL(/sketch=1/)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect(cards(page)).toHaveCount(4)
  await context.setOffline(true)
  await page.reload()
  await expect(cards(page)).toHaveCount(4)
})

test('the cloud page and the pipeline page share the environments', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('delivery'))
  await openCloud(page)
  const details = await openSidebar(page, 'Details')
  await unfold(page, 'Environments')
  await details.getByLabel('Name', { exact: true }).first().fill('Sandbox')
  await details.getByRole('button', { name: 'Open pipeline' }).click()
  await expect(details.getByText('What starts it')).toBeVisible()
  await unfold(page, 'Environments')
  await expect(details.getByLabel('Name', { exact: true }).first()).toHaveValue('Sandbox')
  await expect(card(page, 'Deploy to Development')).toContainText('Sandbox')
})
