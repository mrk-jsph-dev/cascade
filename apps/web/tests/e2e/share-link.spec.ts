import { mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type BrowserContext, type Page } from './test'
import { fromMore, importDocument, settled } from './helpers'

// Share links from the Project menu to a saved copy in another browser, against the static build.
const REPO = resolve(import.meta.dirname, '../../../..')
const SHOTS = 'test-results/share-link'

interface Json { [key: string]: unknown }

const fixture = (path: string): Json & { name: string } => JSON.parse(readFileSync(resolve(REPO, 'packages/model', path), 'utf8'))

async function openTemplate(page: Page, name = 'Digital Wallet'): Promise<void> {
  await page.goto('/templates')
  await page.getByRole('article', { name }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Share link' })

async function shareLink(page: Page): Promise<string> {
  await page.getByTestId('project-menu').click()
  await page.getByRole('menuitem', { name: 'Share link' }).click()
  const field = dialog(page).getByRole('textbox', { name: 'Link' })
  await expect(field).toHaveValue(/#d=1\./)
  return field.inputValue()
}

/** The project's document as the browser exports it. */
async function exported(page: Page): Promise<Json> {
  const download = page.waitForEvent('download')
  await fromMore(page, 'Export project')
  return JSON.parse(readFileSync(await (await download).path(), 'utf8'))
}

/** What a copy keeps: everything but its identity, times and the versions that made it. */
function content(doc: Json): Json {
  const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, createdWith: _createdWith, ...rest } = doc
  return rest
}

async function visitor(newVisitor: () => Promise<BrowserContext>): Promise<Page> {
  return (await newVisitor()).newPage()
}

async function expectNoProjects(page: Page): Promise<void> {
  await page.goto('/app')
  await expect(page.getByRole('heading', { name: 'No projects yet.' })).toBeVisible()
}

test('a shared design opens in another browser and is stored only when a copy is saved', async ({ page, newVisitor }) => {
  await openTemplate(page)
  const link = await shareLink(page)
  expect(link.length).toBeLessThan(8000)
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('project-menu')).toBeFocused()
  const original = await exported(page)

  const guest = await visitor(newVisitor)
  const requests: string[] = []
  const errors: string[] = []
  guest.on('request', request => requests.push(`${request.url()} ${JSON.stringify(request.headers())} ${request.postData() ?? ''}`))
  guest.on('pageerror', error => errors.push(error.message))
  for (let visit = 0; visit < 2; visit++) {
    await guest.goto('about:blank')
    await guest.goto(link)
    await expect(guest.getByRole('heading', { level: 1, name: 'Digital Wallet' })).toBeVisible()
    await expect(guest.getByText(/^\d+ components · \d+ connections · 1 page$/)).toBeVisible()
    await expect(guest.getByTestId('architecture-preview')).toBeVisible()
  }
  await expectNoProjects(guest)

  await guest.goto(link)
  await guest.getByRole('button', { name: 'Save a copy' }).click()
  await expect(guest).toHaveURL(/\/app\/p\/[^/]+\/design$/)
  await expect(guest.getByRole('heading', { level: 1, name: 'Digital Wallet' })).toBeVisible()
  const copy = await exported(guest)
  expect(content(copy)).toEqual(content(original))
  expect(copy.id).not.toBe(original.id)

  // The design never travels to the host: no request holds any part of the payload.
  const payload = link.split('#d=1.')[1]!
  expect(requests.length).toBeGreaterThan(0)
  expect(requests.filter(request => request.includes(payload.slice(0, 40)) || request.includes(payload.slice(-40)))).toEqual([])
  expect(errors).toEqual([])
  await guest.context().close()
})

test('the link follows the design, and the dialog copies it', async ({ page, context, browserName }) => {
  await openTemplate(page)
  const before = await shareLink(page)
  await page.keyboard.press('Escape')
  // Closing hands focus back to the menu button and committing a name hands it to the name; a click
  // before either has happened would lose what it opened.
  await expect(page.getByTestId('project-menu')).toBeFocused()
  await page.getByTestId('project-name').click()
  await page.getByTestId('project-name-input').fill('Renamed wallet')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('project-name')).toBeFocused()
  const after = await shareLink(page)
  expect(after).not.toBe(before)

  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await dialog(page).getByRole('button', { name: 'Copy link' }).click()
    await expect(dialog(page).getByRole('status')).toHaveText('Link copied.')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(after)
  }

  // When the browser refuses, the link is selected instead.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('refused')) } })
  })
  await dialog(page).getByRole('button', { name: 'Copy link' }).click()
  await expect(dialog(page).getByRole('status')).toContainText('did not allow copying')
  const link = dialog(page).getByRole('textbox', { name: 'Link' })
  const selected = () => link.evaluate((field: HTMLInputElement) => field.value.slice(field.selectionStart!, field.selectionEnd!))
  expect(await selected()).toBe(after)

  // Saving the rename in the background changes only the document's time: the link, its selection
  // and the message stay.
  await expect(page.getByTestId('save-status')).toHaveAttribute('title', /^Saved/)
  expect(await selected()).toBe(after)
  await expect(dialog(page).getByRole('status')).toContainText('did not allow copying')
})

test('a design too large for a link says so and offers the export', async ({ page }) => {
  const doc = fixture('fixtures/full.cascade.json')
  // Text that does not compress: a counter run through a multiplicative hash, in base 36.
  const noise = Array.from({ length: 4000 }, (_, i) => (Math.imul(i + 1, 2654435761) >>> 0).toString(36)).join('')
  const pages = doc.pages as Array<{ annotations: Json[] }>
  for (let i = 0; i < 20; i++) {
    pages[0]!.annotations.push({ id: `big-${i}`, shape: 'note', x: 0, y: i * 200, width: 200, height: 140, text: noise.slice(i * 1000, (i + 1) * 1000), includeInPlan: false })
  }
  await importDocument(page, doc)
  await page.getByTestId('project-menu').click()
  await page.getByRole('menuitem', { name: 'Share link' }).click()
  await expect(dialog(page).getByRole('alert')).toContainText('too large for a link')
  const copy = dialog(page).getByRole('button', { name: 'Copy link' })
  await expect(copy).toBeDisabled()
  await expect(copy).toHaveAccessibleDescription('This design is too large for a link.')
  const download = page.waitForEvent('download')
  await dialog(page).getByRole('button', { name: 'Export project' }).click()
  expect((await download).suggestedFilename()).toMatch(/\.cascade\.json$/)
})

test('links that cannot be opened say why, and another link in the same tab is read', async ({ page }) => {
  await openTemplate(page)
  const link = await shareLink(page)
  const fragment = link.slice(link.indexOf('#'))
  for (const [hash, title] of [
    ['', 'This link has no design in it'],
    [fragment.slice(0, -30), 'This link cannot be read'],
    ['#d=2.abc', 'This link needs a newer version of Cascade'],
  ] as const) {
    await page.goto('about:blank')
    await page.goto(`/app/open${hash}`)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Save a copy' })).toHaveCount(0)
  }
  await page.evaluate((hash) => {
    location.hash = hash
  }, fragment)
  await expect(page.getByRole('heading', { level: 1, name: 'Digital Wallet' })).toBeVisible()
})

test('text in a shared design is shown as text', async ({ page }) => {
  const doc = fixture('examples/wallet.cascade.json')
  doc.name = '<img src=x onerror="window.pwned=1">'
  doc.description = '<script>window.pwned=1</script>'
  await importDocument(page, doc)
  await page.goto(await shareLink(page))
  await expect(page.getByRole('heading', { level: 1, name: doc.name })).toBeVisible()
  await expect(page.getByText('<script>window.pwned=1</script>')).toBeVisible()
  expect(await page.evaluate(() => (globalThis as unknown as { pwned?: number }).pwned)).toBeUndefined()
})

test('without browser storage the preview shows and saving says why it cannot', async ({ page, newVisitor }) => {
  await openTemplate(page)
  const link = await shareLink(page)
  const guest = await visitor(newVisitor)
  await guest.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('Site data is blocked.', 'SecurityError')
    }
  })
  await guest.goto(link)
  await expect(guest.getByRole('heading', { level: 1, name: 'Digital Wallet' })).toBeVisible()
  await expect(guest.getByRole('alert')).toContainText('Browser storage is unavailable')
  await expect(guest.getByRole('button', { name: 'Save a copy' })).toBeDisabled()
  // The project list and a project's own page say so too, instead of loading for ever.
  for (const path of ['/app', '/app/p/01J00000000000000000000000/design']) {
    await guest.goto(path)
    await expect(guest.getByText('Browser storage is unavailable', { exact: true })).toBeVisible()
  }
  await guest.context().close()
})

test('a link opens offline once the site is cached', async ({ page, context }) => {
  await openTemplate(page)
  const link = await shareLink(page)
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller) await new Promise(done => navigator.serviceWorker.addEventListener('controllerchange', done, { once: true }))
  })
  await context.setOffline(true)
  await page.goto('/app')
  await settled(page)
  await page.goto(link)
  await expect(page.getByRole('heading', { level: 1, name: 'Digital Wallet' })).toBeVisible()
  await page.getByRole('button', { name: 'Save a copy' }).click()
  await expect(page).toHaveURL(/\/app\/p\/[^/]+\/design$/)
})

test('sharing and saving work with the keyboard alone', async ({ page }) => {
  await openTemplate(page)
  await page.getByTestId('project-menu').focus()
  await page.keyboard.press('Enter')
  const item = page.getByRole('menuitem', { name: 'Share link' })
  await expect(page.getByRole('menu')).toBeVisible()
  for (let i = 0; i < 12 && !(await item.evaluate(el => el === document.activeElement)); i++) await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  const field = dialog(page).getByRole('textbox', { name: 'Link' })
  await expect(field).toHaveValue(/#d=1\./)
  const link = await field.inputValue()
  await dialog(page).getByRole('button', { name: 'Copy link' }).focus()
  await page.keyboard.press('Enter')
  await expect(dialog(page).getByRole('status')).not.toHaveText('')
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('project-menu')).toBeFocused()

  await page.goto(link)
  const save = page.getByRole('button', { name: 'Save a copy' })
  await expect(save).toBeEnabled()
  await save.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/app\/p\/[^/]+\/design$/)
})

for (const width of [320, 850, 1440]) {
  test(`the dialog and the open page fit ${width} px and are accessible`, async ({ page, browserName }) => {
    mkdirSync(SHOTS, { recursive: true })
    await page.setViewportSize({ width, height: width === 320 ? 800 : 900 })
    await openTemplate(page)
    const link = await shareLink(page)
    const check = async (name: string) => {
      await expect.poll(() => page.evaluate(() => document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity).length)).toBe(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
      expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([])
      await page.screenshot({ path: `${SHOTS}/${name}-${width}-${browserName}.png` })
    }
    const box = (await dialog(page).boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    expect(box.height).toBeLessThanOrEqual(900)
    await check('dialog')
    await page.goto(link)
    await expect(page.getByTestId('architecture-preview')).toBeVisible()
    await check('open')
    await page.goto('about:blank')
    await page.goto('/app/open#d=1.broken')
    await expect(page.getByRole('heading', { level: 1, name: 'This link cannot be read' })).toBeVisible()
    await check('damaged')
  })
}
