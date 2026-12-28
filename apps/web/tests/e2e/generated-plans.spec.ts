import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { inflateRawSync } from 'node:zlib'
import { expect, test, type Locator, type Page } from './test'
import { fromMore, importDocument, openLibrary, planWholeProject } from './helpers'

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
const dialog = (page: Page) => page.getByRole('dialog', { name: /^Generate \w+ plan$/ })
const library = (page: Page): Locator => page.getByRole('complementary', { name: 'Components' })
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

/** Downloads the browser's plan archive and returns its path. */
async function browserArchive(page: Page, dir: string): Promise<string> {
  await page.getByTestId('generate-plan').click()
  await expect(dialog(page).getByTestId('plan-readiness')).toBeVisible({ timeout: 60_000 })
  await planWholeProject(page)
  const download = page.waitForEvent('download')
  await dialog(page).getByRole('button', { name: 'Generate ZIP' }).click()
  const path = join(dir, 'browser.zip')
  await (await download).saveAs(path)
  await page.keyboard.press('Escape')
  return path
}

const card = (page: Page, name: string): Locator =>
  cards(page).filter({ has: page.locator('.arch-node span.font-semibold').getByText(name, { exact: true }) })

test('a design sketched from a blank canvas exports the native plan archive of the same document', async ({ page }) => {
  test.setTimeout(300_000)
  const foreign = watchForeignRequests(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await expect(page.getByRole('heading', { name: 'Untitled', exact: true })).toBeVisible()

  await openLibrary(page)
  for (const kind of ['Web app', 'Service', 'Database']) await library(page).getByRole('button', { name: new RegExp(`^Add ${kind} `) }).click()
  await library(page).getByRole('searchbox', { name: 'Search components' }).focus()
  await page.keyboard.press('Escape')
  await expect(cards(page)).toHaveCount(3)
  // Connect mode: the component added last (Database) is the first source; each tap on a target
  // connects in the allowed direction, and the next tap picks a new source.
  await page.getByRole('toolbar', { name: 'Canvas tools' }).getByRole('button', { name: 'Connect mode' }).click()
  await card(page, 'Service').click()
  await card(page, 'Web App').click()
  await card(page, 'Service').click()
  await expect(page.locator('.vue-flow__edge')).toHaveCount(2)
  await page.keyboard.press('Escape')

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
    cli('plan', file, '--out', native)
    expect(sha256(archive)).toBe(sha256(native))
    expect(foreign).toEqual([])
  })
}
