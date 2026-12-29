import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from './test'
import { addButton, card, catalogLoaded, chooseCloud, chooseTool, deselect, drag, fitCanvas, fromMore, importDocument, openPage, openProjectSection, openSidebar, place, settleToasts, showParts, showView, stageCard, unfold } from './helpers'

// Pipeline stages on the canvas: their steps, order and triggers, on their own or beside an
// architecture, against the static build with the real engine.
const REPO = resolve(import.meta.dirname, '../../../..')
const read = (name: string) => JSON.parse(readFileSync(join(REPO, `packages/model/fixtures/readiness/${name}.cascade.json`), 'utf8'))
const cards = (page: Page) => page.locator('.vue-flow__node-arch')
const edges = (page: Page) => page.locator('.vue-flow__edge')
const undo = (page: Page) => page.getByRole('button', { name: /^Undo/ }).first()

/** Opens an empty canvas and the pipeline's part of the project's details. */
async function startPipeline(page: Page): Promise<Locator> {
  await page.goto('/app/sketch')
  await expect(page.getByTestId('canvas-empty')).toBeVisible()
  return openProjectSection(page, 'Pipeline')
}

/** Picks an entry of the toolbar's Add list by what is typed, for the selected stage or to place next. */
async function choose(page: Page, text: string, name?: RegExp): Promise<void> {
  await addButton(page).click()
  await page.getByTestId('add-list').getByRole('combobox').fill(text)
  await catalogLoaded(page.getByTestId('add-list'))
  await page.getByTestId('add-list').getByRole('option', name ? { name } : {}).first().click()
  await expect(page.getByTestId('add-list')).toBeHidden()
}

const centre = async (locator: Locator) => {
  const box = (await locator.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
/** Draws an arrow from one card to another. */
async function connect(page: Page, from: string, to: string): Promise<void> {
  await chooseTool(page, 'Arrow')
  await drag(page, await centre(card(page, from)), await centre(card(page, to)))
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

test('stages the page leaves out are named, and Show puts them back in one step', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('pipeline-only'))
  const details = await openProjectSection(page, 'Pipeline')
  const hidden = details.getByTestId('hidden-stages')
  await expect(hidden).toContainText('2 stages are not on this page: Ship, Tell the team. The plan still has them.')
  await expectAccessible(page)
  await hidden.getByRole('button', { name: 'Show them' }).click()
  await expect(cards(page)).toHaveCount(3)
  await expect(hidden).toHaveCount(0)
  await undo(page).click()
  await expect(cards(page)).toHaveCount(1)
  await expect(hidden).toBeVisible()
})

test.describe('starting with the pipeline', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
  })

  test('a suggestion becomes a pipeline with triggers, conditions and own steps, and the plan has it', async ({ page }) => {
    test.setTimeout(240_000)
    const details = await startPipeline(page)
    await details.getByRole('combobox', { name: 'Language of the code' }).click()
    await page.getByRole('option', { name: 'Python', exact: true }).click()
    await page.getByTestId('suggest-pipeline').click()
    await expect(cards(page)).toHaveCount(4)
    await expect(edges(page)).toHaveCount(4)
    await undo(page).click()
    await expect(cards(page)).toHaveCount(0)
    await page.getByRole('button', { name: /^Redo/ }).first().click()
    await expect(cards(page)).toHaveCount(4)

    await details.getByRole('combobox', { name: 'Platform' }).click()
    await page.getByRole('option', { name: 'GitHub Actions', exact: true }).click()
    await details.getByRole('button', { name: /^What starts it/ }).click()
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
    await openProjectSection(page, 'Environments')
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
    expect(doc.pages).toHaveLength(1)
    expect(doc.design.delivery.pipeline).toMatchObject({
      platform: 'github-actions',
      triggers: [{ kind: 'change-proposed' }, { kind: 'branch-updated', branches: ['main', 'release/**'] }],
    })
    expect(doc.design.delivery.pipeline.stages.at(-1)).toMatchObject({ runsOn: ['branch-updated'], runWhen: 'always' })

    // The browser and the CLI write the same archive, workflow included.
    await page.getByTestId('generate-plan').click()
    const plan = page.getByRole('dialog', { name: /^Generate plan$/ })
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
    await page.goto('/app/sketch')
    for (const [text, x] of [['build', 500], ['test', 850], ['deploy', 1200]] as const) await place(page, text, { name: new RegExp(`^${text} stage`, 'i'), at: { x, y: 400 } })
    await expect(cards(page)).toHaveCount(3)
    await connect(page, 'Build', 'Test')
    await connect(page, 'Test', 'Deploy')
    await expect(edges(page)).toHaveCount(2)
    await connect(page, 'Deploy', 'Build')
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

  test('a step placed on a stage joins it, and on empty canvas starts a stage of its own', async ({ page }) => {
    const details = await startPipeline(page)
    await details.getByTestId('suggest-pipeline').click()
    await expect(cards(page)).toHaveCount(4)
    await page.getByRole('button', { name: 'Sidebar', exact: true }).click()
    await fitCanvas(page)
    const scan = await centre(card(page, 'Scan'))
    await place(page, 'secrets', { name: /^Scan for secrets/, at: scan })
    await expect(card(page, 'Scan')).toContainText('4 steps')
    await expect(cards(page)).toHaveCount(4)
    // A step chosen while a stage is selected would join that stage.
    await deselect(page)
    await place(page, 'notify', { name: /^Notify the team/, at: { x: scan.x, y: scan.y + 200 } })
    await expect(cards(page)).toHaveCount(5)
    await expect(card(page, 'Notify the team')).toContainText('1 step')
  })

  test('works with the keyboard alone', async ({ page }) => {
    await page.goto('/app/sketch')
    await expect(page.getByTestId('canvas-empty')).toBeVisible()
    await page.keyboard.press('/')
    const search = page.getByTestId('add-search').getByRole('combobox')
    await expect(search).toBeFocused()
    await search.fill('build stage')
    await catalogLoaded(page.getByTestId('add-search'))
    await expect(page.getByRole('option', { name: /^Build stage/ }).first()).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(card(page, 'Build')).toBeFocused()
    // With the stage selected, the same search adds a step to it.
    await page.keyboard.press('/')
    await expect(page.getByTestId('add-search')).toContainText('Build')
    await search.fill('coverage')
    await expect(page.getByRole('option').first()).toContainText('coverage', { ignoreCase: true })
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

test('the stages a design has but does not show are laid out clear of the rest, as one step to undo', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const doc = read('delivery')
  const { stages } = doc.design.delivery.pipeline
  await importDocument(page, doc)
  const before = await cards(page).count()
  await showParts(page, 'stage')
  await expect(cards(page)).toHaveCount(before + stages.length)
  const boxes = await cards(page).evaluateAll(all => all.map(el => el.getBoundingClientRect().toJSON() as DOMRect))
  expect(boxes.filter((a, i) => boxes.some((b, j) => j > i && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom))).toEqual([])

  // The sign-in steps follow the main cloud.
  await chooseCloud(page, 'Google Cloud')
  await stageCard(page, 'Deploy to Development').click()
  const details = await openSidebar(page, 'Details')
  await expect(details.locator('[data-step="gcp-login"]')).toBeVisible()
  await expect(details.locator('[data-step="deploy-infrastructure"]')).toHaveCount(0)
  await undo(page).click()
  await undo(page).click()
  await expect(cards(page)).toHaveCount(before)
})

test('an approval is set on the environment, and a stage without one is told why not', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('delivery'))
  await showParts(page, 'stage')
  await stageCard(page, 'Build').click()
  await choose(page, 'manual approval')
  await expect(page.getByText(/Choose the environment Build deploys to first/).first()).toBeVisible()
  await stageCard(page, 'Deploy to Development').click()
  await choose(page, 'manual approval')
  await stageCard(page, 'Deploy to Development').click()
  const details = await openSidebar(page, 'Details')
  await details.getByRole('button', { name: 'Whole pipeline' }).click()
  await openProjectSection(page, 'Environments')
  await expect(details.getByRole('combobox', { name: 'Deploys' }).first()).toHaveText('Manual approval')
  await expect(details.getByText(/GitHub asks for an approval only when/)).toBeVisible()
})

test('a drawn arrow is attached to stages without a pointer', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const doc = JSON.parse(readFileSync(join(REPO, 'packages/model/fixtures/delivery/pipeline-azure.cascade.json'), 'utf8'))
  const arrow = doc.pages.flatMap((p: { annotations: { shape: string, id: string }[] }) => p.annotations).find((a: { shape: string }) => a.shape === 'arrow')
  await importDocument(page, doc)
  await openPage(page, doc.pages.find((p: { annotations: { id: string }[] }) => p.annotations.some(a => a.id === arrow.id)).name)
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
  const details = await openProjectSection(page, 'Pipeline')
  await details.getByRole('combobox', { name: 'Platform' }).click()
  await page.getByRole('option', { name: 'Other, in your own words', exact: true }).click()
  await details.getByRole('textbox', { name: 'Platform name' }).fill('Our build server')
  await details.getByRole('textbox', { name: 'Platform name' }).press('Enter')
  await page.getByTestId('generate-plan').click()
  const plan = page.getByRole('dialog', { name: /^Generate plan$/ })
  await expect(plan.getByTestId('plan-file-name')).toBeVisible({ timeout: 60_000 })
  await expect(plan.getByRole('checkbox', { name: 'Pipeline workflow' })).toBeDisabled()
})

test.describe('before the catalog arrives', () => {
  /** Requests to the engine wait for `letGo`. */
  async function holdBack(page: Page): Promise<void> {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.addInitScript(() => {
      const held: (() => void)[] = []
      let holding = true
      window.Worker = class extends Worker {
        override postMessage(message: unknown, options?: StructuredSerializeOptions | Transferable[]) {
          const send = () => super.postMessage(message, options as StructuredSerializeOptions)
          if (holding) held.push(send)
          else send()
        }
      }
      window.addEventListener('let-go', () => {
        holding = false
        held.forEach(send => send())
      })
    })
  }
  const letGo = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('let-go')))

  /** Opens a part of the project's details while the catalog is held back. */
  async function openEarly(page: Page, open: () => Promise<unknown>, section: string): Promise<Locator> {
    await holdBack(page)
    await open()
    const details = await openProjectSection(page, section, { loaded: false })
    await expect(details.getByText('Loading the technology catalog.')).not.toHaveCount(0)
    return details
  }

  test('a list that is open stays as it is when it does', async ({ page }) => {
    const details = await openEarly(page, async () => {
      await page.goto('/app/sketch')
      await expect(page.getByTestId('canvas-empty')).toBeVisible()
    }, 'Pipeline')
    const platform = details.getByRole('combobox', { name: 'Platform' })
    await platform.click()
    const other = page.getByRole('option', { name: 'Other, in your own words', exact: true })
    await expect(other).toBeVisible()
    const before = await page.getByRole('option').allTextContents()
    expect(before.join()).not.toContain('GitLab')

    await letGo(page)
    // What else waits for the catalog shows that it is there.
    await expect(page.getByTestId('suggest-pipeline')).toBeEnabled({ timeout: 60_000 })
    expect(await page.getByRole('option').allTextContents()).toEqual(before)
    await other.click()
    await expect(details.getByRole('textbox', { name: 'Platform name' })).toBeVisible()
    // Opened again, it has everything.
    await platform.click()
    await expect(page.getByRole('option', { name: 'GitLab CI/CD' })).toBeVisible()
  })

  test('the entries of the Add list stay where they are when it does', async ({ page }) => {
    await holdBack(page)
    await page.goto('/app/sketch')
    await addButton(page).click()
    const list = page.getByTestId('add-list')
    await list.getByRole('combobox').fill('service')
    await expect(list.getByText('Loading the technology catalog.')).toBeVisible()
    await expect.poll(() => list.evaluate(el => el.getAnimations().length)).toBe(0)
    const service = list.getByRole('option', { name: /^Service / }).first()
    const top = () => service.evaluate(option => Math.round(option.getBoundingClientRect().top))
    const before = await top()
    await letGo(page)
    await expect(list.getByText('AWS services')).toBeAttached({ timeout: 60_000 })
    await catalogLoaded(list)
    expect(await top()).toBe(before)
  })

  for (const platform of ['Leave to the coding agent', 'GitLab CI/CD']) {
    test(`nothing in the project panel moves when it does, with the platform "${platform}"`, async ({ page }) => {
      const doc = read('cloud-only')
      if (platform === 'GitLab CI/CD') doc.design.delivery.pipeline = { ...doc.design.delivery.pipeline, customPlatform: platform, platformDecision: { status: 'confirmed', source: 'user' } }
      const details = await openEarly(page, () => importDocument(page, doc), 'Pipeline')
      await unfold(page, 'Environments')
      const add = details.getByTestId('add-environment')
      await add.scrollIntoViewIfNeeded()
      const top = () => add.evaluate(button => Math.round(button.getBoundingClientRect().top))
      const before = await top()
      await expect(details.getByRole('combobox', { name: 'Platform' })).toHaveText(platform)
      await letGo(page)
      await catalogLoaded(details)
      await expect(details.getByRole('combobox', { name: 'Language of the code' })).toHaveText('.NET')
      await expect(details.getByRole('combobox', { name: 'Platform' })).toHaveText(platform)
      expect(await top()).toBe(before)
    })
  }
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
  await expect(page.getByTestId('suggest-pipeline')).toBeDisabled()
  await addButton(page).click()
  await page.getByTestId('add-list').getByRole('combobox').fill('pipeline stage')
  await expect(page.getByRole('option', { name: /^Custom stage/ })).toBeVisible()
  await expect(page.getByRole('option', { name: /^(Build|Test|Scan|Deploy) stage/ })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await place(page, 'custom stage', { name: /^Custom stage/, at: { x: 700, y: 700 } })
  await expect(card(page, 'Custom')).toContainText('No steps yet')
})

for (const width of [1440, 850, 320] as const) {
  test(`the outline, a stage and the pipeline fit and are accessible at ${width} px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 })
    const doc = read('java-services')
    await importDocument(page, doc)
    const project = await openProjectSection(page, 'Pipeline')
    await project.getByTestId('pipeline-section').getByRole('button', { name: /^(Show them|Show it|Suggest a pipeline)$/ }).click()
    await expect(stageCard(page, 'Build')).toBeAttached()
    await page.keyboard.press('Escape')
    if (width > 850) await page.getByRole('button', { name: 'Sidebar', exact: true }).click()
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
    await expect(details.getByRole('heading', { level: 2, name: 'Project' })).toBeVisible()
    await openProjectSection(page, 'Pipeline')
    await expectAccessible(page)
  })
}

test.describe('by touch', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })
  test('a stage is placed and gets a step by tapping', async ({ page }) => {
    await page.goto('/app/sketch')
    const list = page.getByTestId('add-list')
    await addButton(page).tap()
    await list.getByRole('combobox').fill('build stage')
    await catalogLoaded(list)
    await list.getByRole('option', { name: /^Build stage/ }).tap()
    // The code for stages loads the first time one is chosen.
    await expect(page.getByTestId('canvas-hint')).toContainText(/^\s*Tap where the/)
    await page.touchscreen.tap(195, 300)
    await expect(cards(page)).toHaveCount(1)
    await addButton(page).tap()
    await list.getByRole('combobox').fill('coverage')
    await list.getByRole('option').first().tap()
    await expect(card(page, 'Build')).toContainText('4 steps')
  })
})

test('is saved in this browser and reopened offline', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright serves pages offline through a service worker only in Chromium.')
  await page.setViewportSize({ width: 1440, height: 900 })
  const details = await startPipeline(page)
  await details.getByTestId('suggest-pipeline').click()
  await expect(page).not.toHaveURL(/sketch=1/)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect(cards(page)).toHaveCount(4)
  await context.setOffline(true)
  await page.reload()
  await expect(cards(page)).toHaveCount(4)
})

test('renaming an environment renames it on the stages that deploy to it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, read('delivery'))
  await showParts(page, 'stage')
  const details = await openProjectSection(page, 'Environments')
  await details.getByLabel('Name', { exact: true }).first().fill('Sandbox')
  await expect(stageCard(page, 'Deploy to Development')).toContainText('Sandbox')
})
