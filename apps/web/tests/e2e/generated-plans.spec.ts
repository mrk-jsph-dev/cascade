import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { inflateRawSync } from 'node:zlib'
import { expect, test, type Locator, type Page } from './test'
import { card, chooseTool, drag, fromMore, importDocument, place, planReady } from './helpers'

// Plans for designs nobody prepared: one sketched on a blank canvas through the editor, and
// designs generated from random editing sessions (several pages, groups, notes in the plan, names
// that read like Markdown, HTML or instructions). The browser's archive must equal the native
// CLI's archive of the very same document, byte for byte.
const REPO = resolve(import.meta.dirname, '../../../..')
const GENERATED = join(REPO, 'packages/model/fixtures/generated')
const CLI = join(REPO, 'engine/src/Cascade.Cli')
/**
 * Planning-ready with AI components and decisions; eight pages with groups and a note; nine
 * connections; configured with AI components and five decisions.
 */
const SEEDS = ['seed-35', 'seed-10', 'seed-31', 'seed-07']

const sha256 = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex')
const cli = (...args: string[]) => execFileSync('dotnet', ['run', '--project', CLI, '-c', 'Release', '--', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
const dialog = (page: Page) => page.getByRole('dialog', { name: /^Generate plan$/ })
const cards = (page: Page): Locator => page.locator('.vue-flow__node-arch')

test.describe.configure({ mode: 'serial' })

function watchForeignRequests(page: Page): string[] {
  const foreign: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (['http:', 'https:'].includes(url.protocol) && url.origin !== 'http://localhost:4173') foreign.push(request.url())
  })
  return foreign
}

/** One entry of a ZIP archive, read from its central directory record (stored or deflated). */
function zipEntry(path: string, suffix: string): string {
  const bytes = readFileSync(path)
  for (let i = bytes.indexOf('PK\x01\x02', 0, 'latin1'); i >= 0; i = bytes.indexOf('PK\x01\x02', i + 4, 'latin1')) {
    const name = bytes.toString('utf8', i + 46, i + 46 + bytes.readUInt16LE(i + 28))
    if (!name.endsWith(suffix)) continue
    const method = bytes.readUInt16LE(i + 10)
    const size = bytes.readUInt32LE(i + 20)
    const local = bytes.readUInt32LE(i + 42)
    const start = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28)
    const data = bytes.subarray(start, start + size)
    return (method === 8 ? inflateRawSync(data) : data).toString('utf8')
  }
  throw new Error(`${suffix} is not in ${path}`)
}

/** Downloads the browser's plan archive and returns its path. Boxes without a type go in as open questions. */
async function browserArchive(page: Page, dir: string): Promise<string> {
  await page.getByTestId('generate-plan').click()
  const undecided = dialog(page).getByRole('button', { name: 'Not decided', exact: true })
  await expect(undecided.first().or(dialog(page).getByTestId('plan-readiness'))).toBeVisible({ timeout: 60_000 })
  // An answered box leaves the list.
  for (let left = await undecided.count(); left > 0; left--) {
    await undecided.first().click()
    await expect(undecided).toHaveCount(left - 1)
  }
  await expect(dialog(page).getByTestId('plan-readiness')).toBeVisible({ timeout: 60_000 })
  await planReady(page)
  const download = page.waitForEvent('download')
  await dialog(page).getByRole('button', { name: 'Generate ZIP' }).click()
  const path = join(dir, 'browser.zip')
  await (await download).saveAs(path)
  await page.keyboard.press('Escape')
  return path
}

test('a design drawn on a blank canvas exports the native plan archive of the same document', async ({ page }) => {
  test.setTimeout(300_000)
  const foreign = watchForeignRequests(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await expect(page.getByRole('heading', { name: 'Untitled', exact: true })).toBeVisible()

  for (const [part, x] of [['Web app', 320], ['Service', 680], ['Database', 1040]] as const) await place(page, part, { at: { x, y: 450 } })
  await expect(cards(page)).toHaveCount(3)
  // One arrow tool: what each arrow means follows from what it joins.
  for (const [from, to] of [['Web App', 'Service'], ['Service', 'Database']] as const) {
    await chooseTool(page, 'Arrow')
    const [a, b] = [(await card(page, from).boundingBox())!, (await card(page, to).boundingBox())!]
    await drag(page, { x: a.x + a.width / 2, y: a.y + a.height / 2 }, { x: b.x + b.width / 2, y: b.y + b.height / 2 })
  }
  await expect(page.locator('.vue-flow__edge')).toHaveCount(2)

  const dir = mkdtempSync(join(tmpdir(), 'cascade-sketched-'))
  const archive = await browserArchive(page, dir)
  const download = page.waitForEvent('download')
  await fromMore(page, 'Export project')
  const project = join(dir, 'project.cascade.json')
  await (await download).saveAs(project)

  const doc = JSON.parse(readFileSync(project, 'utf8')) as { updatedAt: string, nodes: Array<{ kind: string }>, edges: unknown[] }
  expect(doc.nodes.map(n => n.kind).sort()).toEqual(['database', 'service', 'webApp'])
  expect(doc.edges).toHaveLength(2)
  // The plan is built from the document as saved, so the project exported after it is the same
  // document, down to its save time, and the native archive is compared without adjusting either.
  const planned = JSON.parse(zipEntry(archive, '/architecture.json')) as { updatedAt: string }
  expect(planned.updatedAt).toBe(doc.updatedAt)
  const native = join(dir, 'native.zip')
  cli('plan', project, '--out', native)
  expect(sha256(archive)).toBe(sha256(native))
  expect(foreign).toEqual([])
})

const DESIGNS = [
  ...SEEDS.map(seed => ({ seed, file: join(GENERATED, `${seed}.cascade.json`) })),
  { seed: 'node-services', file: join(REPO, 'packages/model/fixtures/readiness/node-services.cascade.json') },
  { seed: 'python-services', file: join(REPO, 'packages/model/fixtures/readiness/python-services.cascade.json') },
  { seed: 'java-services', file: join(REPO, 'packages/model/fixtures/readiness/java-services.cascade.json') },
  { seed: 'shared-steps', file: join(REPO, 'packages/model/fixtures/readiness/shared-steps.cascade.json') },
  { seed: 'gcp-services', file: join(REPO, 'packages/model/fixtures/readiness/gcp-services.cascade.json') },
  { seed: 'ai-assistant', file: join(REPO, 'packages/model/fixtures/readiness/ai-assistant.cascade.json') },
]

for (const { seed, file } of DESIGNS) {
  test(`design ${seed} exports the native plan archive`, async ({ page }) => {
    test.setTimeout(300_000)
    const foreign = watchForeignRequests(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await importDocument(page, JSON.parse(readFileSync(file, 'utf8')) as { name: string })
    const dir = mkdtempSync(join(tmpdir(), `cascade-${seed}-`))
    const archive = await browserArchive(page, dir)
    const native = join(dir, 'native.zip')
    // The same answer for the native plan: every named box without a type is "Not decided".
    const design = JSON.parse(readFileSync(file, 'utf8')) as { updatedAt: string, pages: Array<{ annotations: Array<{ shape: string, text: string, includeInPlan?: boolean }> }> }
    for (const drawing of design.pages.flatMap(p => p.annotations)) {
      if (['rectangle', 'ellipse', 'diamond'].includes(drawing.shape) && drawing.text.trim() !== '') drawing.includeInPlan ??= true
    }
    // Answering is an edit, so it changes the time of the last one.
    design.updatedAt = (JSON.parse(zipEntry(archive, '/architecture.json')) as { updatedAt: string }).updatedAt
    const planned = join(dir, 'planned.cascade.json')
    writeFileSync(planned, JSON.stringify(design))
    cli('plan', planned, '--out', native)
    expect(sha256(archive)).toBe(sha256(native))
    expect(foreign).toEqual([])
  })
}
