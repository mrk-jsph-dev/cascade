import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from './test'
import { fromMore, importDocument, planWholeProject } from './helpers'

// The optional Terraform files in the plan export, for each cloud, against the static build with the
// real engine. The archive must equal `cascade plan --include terraform` byte for byte.
const REPO = resolve(import.meta.dirname, '../../../..')
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const fixture = (name: string) => JSON.parse(readFileSync(join(REPO, `packages/model/fixtures/${name}.cascade.json`), 'utf8')) as { id: string, name: string }

const plan = (page: Page) => page.getByRole('dialog', { name: /^Generate \w+ plan$/ })
const terraform = (page: Page) => plan(page).getByRole('checkbox', { name: 'Infrastructure files (Terraform)' })
const hash = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex')

async function openPlan(page: Page): Promise<void> {
  await page.getByTestId('generate-plan').click()
  await expect(plan(page).getByTestId('plan-file-name')).toBeVisible({ timeout: 60_000 })
  await planWholeProject(page)
}

for (const [cloud, include] of [['aws', 'terraform'], ['gcp', 'terraform'], ['azure', 'infrastructure,terraform']] as const) {
  test(`the ${cloud} files are added on request and equal the CLI's`, async ({ page, context }) => {
    test.setTimeout(240_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    // The azure design uses services outside the Bicep template; this one has both formats.
    await importDocument(page, fixture(cloud === 'azure' ? 'readiness/delivery' : `delivery/terraform-${cloud}`))
    const dir = mkdtempSync(join(tmpdir(), 'cascade-terraform-'))
    const exported = page.waitForEvent('download')
    await fromMore(page, 'Export project')
    const documentPath = join(dir, 'design.cascade.json')
    await (await exported).saveAs(documentPath)

    await openPlan(page)
    const files = plan(page).getByRole('list', { name: 'Files in the ZIP' })
    await expect(terraform(page)).toBeEnabled()
    await expect(terraform(page)).not.toBeChecked()
    await expect(files).not.toContainText('reference/terraform')
    // The engine is loaded, so the files are written without a connection.
    await context.setOffline(true)
    await terraform(page).focus()
    await page.keyboard.press('Space')
    await expect(terraform(page)).toBeChecked()
    if (cloud === 'azure') await plan(page).getByRole('checkbox', { name: 'Infrastructure template' }).check()
    for (const name of ['terraform.tf', 'providers.tf', 'variables.tf', 'main.tf', 'terraform.tfvars.example']) await expect(files).toContainText(`reference/terraform/${name}`)
    if (cloud === 'azure') await expect(files).toContainText('reference/infra/main.bicep')

    const download = page.waitForEvent('download')
    await plan(page).getByRole('button', { name: 'Generate ZIP' }).click()
    const zipPath = join(dir, 'browser.zip')
    await (await download).saveAs(zipPath)
    const nativePath = join(dir, 'native.zip')
    execFileSync('dotnet', ['run', '--project', join(REPO, 'engine/src/Cascade.Cli'), '-c', 'Release', '--', 'plan', documentPath, '--out', nativePath, '--include', include], { stdio: 'pipe' })
    expect(hash(zipPath)).toBe(hash(nativePath))
  })
}

test('a design without a cloud says why the files are not available', async ({ page }) => {
  await importDocument(page, fixture('readiness/simple-ready'))
  await openPlan(page)
  await expect(terraform(page)).toBeDisabled()
  await expect(plan(page).getByTestId('plan-artifact-terraform')).toContainText('No deployment design yet. Set one up in Cloud design.')
})

for (const width of [1440, 850, 320]) {
  test(`at ${width} px the three references are readable and accessible`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await importDocument(page, fixture('delivery/terraform-aws'))
    await openPlan(page)
    await terraform(page).check()
    await expect(plan(page).getByRole('list', { name: 'Files in the ZIP' })).toContainText('reference/terraform/main.tf')
    await terraform(page).scrollIntoViewIfNeeded()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.evaluate(async () => {
      await Promise.all(document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity).map(a => a.finished.catch(() => {})))
    })
    const results = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(WCAG).analyze()
    expect(results.violations.map(v => v.id)).toEqual([])
  })
}
