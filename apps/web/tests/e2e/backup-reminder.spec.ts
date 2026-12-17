import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

// The backup reminder on Projects and Settings against the static build. Each test starts with an
// empty browser profile. A project is made "due" by writing its reminder counters directly, since
// reaching 50 saves through the UI would take as many autosaves.

const REMINDER_TITLE = 'Back up your projects'
// Above the threshold for persistent storage as well (200), so the result does not depend on whether
// the browser grants persistence.
const DUE_SAVES = 250

async function openTemplate(page: Page, name: string): Promise<void> {
  await page.goto('/templates')
  await page.getByRole('article', { name }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}

/** Creates a project from a template, then leaves it so its edit lock and autosave are released. */
async function createProject(page: Page, name: string): Promise<void> {
  await openTemplate(page, name)
  await page.goto('/app')
  await expect(page.getByRole('list', { name: 'Projects' })).toBeVisible()
}

/** Overwrites the reminder counters of the project with this name, directly in IndexedDB. */
async function setCounters(page: Page, name: string, counters: { savesSinceExport: number, unexportedSince: string | null }): Promise<void> {
  await page.evaluate(({ name, counters }) => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('cascade')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction('projects', 'readwrite')
      const store = tx.objectStore('projects')
      const all = store.getAll()
      all.onsuccess = () => {
        const record = (all.result as Array<{ name: string }>).find(project => project.name === name)
        if (!record) {
          reject(new Error(`No project named ${name}`))
          return
        }
        store.put({ ...record, ...counters })
      }
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => reject(tx.error)
    }
  }), { name, counters })
}

async function readCounters(page: Page, name: string): Promise<{ savesSinceExport?: number, unexportedSince?: string | null }> {
  return page.evaluate(name => new Promise((resolve, reject) => {
    const open = indexedDB.open('cascade')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const all = db.transaction('projects').objectStore('projects').getAll()
      all.onsuccess = () => {
        db.close()
        const record = (all.result as Array<{ name: string, savesSinceExport?: number, unexportedSince?: string | null }>).find(project => project.name === name)
        resolve({ savesSinceExport: record?.savesSinceExport, unexportedSince: record?.unexportedSince })
      }
    }
  }), name)
}

const reminder = (page: Page) => page.getByRole('region', { name: REMINDER_TITLE })

test('a project without unexported work shows no reminder on Projects or Settings', async ({ page }) => {
  await createProject(page, 'Digital Wallet')
  await expect(page.getByRole('list', { name: 'Projects' }).getByRole('listitem')).toHaveCount(1)
  await expect(reminder(page)).toHaveCount(0)
  await page.goto('/app/settings')
  await expect(page.getByRole('table', { name: 'Storage used by each project' })).toBeVisible()
  await expect(reminder(page)).toHaveCount(0)
})

test('a project with many unexported saves shows the reminder on Projects and Settings, naming it', async ({ page }) => {
  await createProject(page, 'Digital Wallet')
  await setCounters(page, 'Digital Wallet', { savesSinceExport: DUE_SAVES, unexportedSince: new Date().toISOString() })

  await page.goto('/app')
  await expect(reminder(page)).toBeVisible()
  await expect(reminder(page)).toContainText('“Digital Wallet” has changes that exist only in this browser')

  await page.goto('/app/settings')
  await expect(reminder(page)).toBeVisible()
  await expect(reminder(page)).toContainText('“Digital Wallet”')
})

test('only the projects at risk are named', async ({ page }) => {
  await createProject(page, 'Digital Wallet')
  await createProject(page, 'Flash Sale')
  await setCounters(page, 'Flash Sale', { savesSinceExport: DUE_SAVES, unexportedSince: new Date().toISOString() })
  await page.goto('/app')
  await expect(reminder(page)).toContainText('“Flash Sale” has changes')
  await expect(reminder(page)).not.toContainText('Digital Wallet')
})

test('Remind me later hides the reminder, and it stays hidden after a reload', async ({ page }) => {
  await createProject(page, 'Digital Wallet')
  await setCounters(page, 'Digital Wallet', { savesSinceExport: DUE_SAVES, unexportedSince: new Date().toISOString() })
  await page.goto('/app')
  await expect(reminder(page)).toBeVisible()

  await reminder(page).getByRole('button', { name: 'Remind me later' }).click()
  await expect(reminder(page)).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('list', { name: 'Projects' }).getByRole('listitem')).toHaveCount(1)
  await expect(reminder(page)).toHaveCount(0)
  await page.goto('/app/settings')
  await expect(page.getByRole('table', { name: 'Storage used by each project' })).toBeVisible()
  await expect(reminder(page)).toHaveCount(0)
  // Postponing is not a backup: the counters are untouched.
  expect((await readCounters(page, 'Digital Wallet')).savesSinceExport).toBe(DUE_SAVES)
})

test('Back up all projects from the reminder downloads a backup and clears the reminder', async ({ page }) => {
  await createProject(page, 'Digital Wallet')
  await setCounters(page, 'Digital Wallet', { savesSinceExport: DUE_SAVES, unexportedSince: new Date().toISOString() })
  await page.goto('/app')

  const downloadPromise = page.waitForEvent('download')
  await reminder(page).getByRole('button', { name: 'Back up all projects' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/^cascade-backup-\d{4}-\d{2}-\d{2}\.json$/)
  expect(JSON.parse(readFileSync((await download.path())!, 'utf8'))).toMatchObject({ format: 'cascade.backup', documents: [{ name: 'Digital Wallet' }] })

  await expect(reminder(page)).toHaveCount(0)
  expect(await readCounters(page, 'Digital Wallet')).toEqual({ savesSinceExport: 0, unexportedSince: null })
  await page.reload()
  await expect(page.getByRole('list', { name: 'Projects' }).getByRole('listitem')).toHaveCount(1)
  await expect(reminder(page)).toHaveCount(0)
})

test('exporting the one project at risk clears the reminder', async ({ page }) => {
  await createProject(page, 'Digital Wallet')
  await setCounters(page, 'Digital Wallet', { savesSinceExport: DUE_SAVES, unexportedSince: new Date().toISOString() })
  await page.goto('/app')
  await expect(reminder(page)).toBeVisible()

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export Digital Wallet' }).click()
  expect((await downloadPromise).suggestedFilename()).toMatch(/\.json$/)

  await expect(reminder(page)).toHaveCount(0)
  expect(await readCounters(page, 'Digital Wallet')).toEqual({ savesSinceExport: 0, unexportedSince: null })
})

test('exporting a project clears a postponed reminder, so the next due project shows it again', async ({ page }) => {
  await createProject(page, 'Digital Wallet')
  await createProject(page, 'Flash Sale')
  const now = new Date().toISOString()
  await setCounters(page, 'Digital Wallet', { savesSinceExport: DUE_SAVES, unexportedSince: now })
  await page.goto('/app')
  await reminder(page).getByRole('button', { name: 'Remind me later' }).click()
  await expect(reminder(page)).toHaveCount(0)

  // Export the project that is not at risk: the postponement is dropped, and the at-risk one shows again.
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export Flash Sale' }).click()
  await downloadPromise
  await page.reload()
  await expect(reminder(page)).toBeVisible()
  await expect(reminder(page)).toContainText('“Digital Wallet”')
})

test('a project unsaved to file for over seven days is due even with few saves', async ({ page }) => {
  await createProject(page, 'Digital Wallet')
  const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString()
  await setCounters(page, 'Digital Wallet', { savesSinceExport: 3, unexportedSince: eightDaysAgo })
  await page.goto('/app')
  // Browsers that granted persistent storage skip small, old reminders; read the setting first.
  const persisted = await page.evaluate(() => navigator.storage.persisted())
  if (persisted) await expect(reminder(page)).toHaveCount(0)
  else await expect(reminder(page)).toBeVisible()
})
