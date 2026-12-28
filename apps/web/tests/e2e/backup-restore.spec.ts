import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { expect, test, type Page } from './test'
import { fromMore } from './helpers'

// Backup restore paths outside Settings, and the local-data lifecycle across client-side
// navigation. Each test starts with an empty browser profile.
const require = createRequire(import.meta.url)
const WALLET = readFileSync(require.resolve('@cascade/model/examples/wallet.cascade.json'), 'utf8')

async function openTemplate(page: Page, name: string): Promise<void> {
  await page.goto('/templates')
  await page.getByRole('article', { name }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}

async function importFile(page: Page, name: string, contents: string | Buffer): Promise<void> {
  await page.locator('input[type="file"]').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(contents) })
}

const usageTable = (page: Page) => page.getByRole('table', { name: 'Storage used by each project' })

/** Changes the stored text of the project called `name`, behind the app's back. */
async function replaceStoredText(page: Page, name: string, change: (text: string) => string): Promise<string> {
  const read = await storedText(page, name)
  const text = change(read)
  await page.evaluate(({ name, text }) => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('cascade')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const database = open.result
      const transaction = database.transaction(['projects', 'documents'], 'readwrite')
      transaction.objectStore('projects').getAll().onsuccess = (event) => {
        const projects = (event.target as IDBRequest<{ id: string, name: string }[]>).result
        const documents = transaction.objectStore('documents')
        documents.get(projects.find(p => p.name === name)!.id).onsuccess = (found) => {
          documents.put({ ...(found.target as IDBRequest<object>).result, text })
        }
      }
      transaction.oncomplete = () => {
        database.close()
        resolve()
      }
      transaction.onerror = () => reject(transaction.error)
    }
  }), { name, text })
  return text
}

async function storedText(page: Page, name: string): Promise<string> {
  return page.evaluate(name => new Promise<string>((resolve, reject) => {
    const open = indexedDB.open('cascade')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const database = open.result
      const transaction = database.transaction(['projects', 'documents'])
      let text = ''
      transaction.objectStore('projects').getAll().onsuccess = (event) => {
        const projects = (event.target as IDBRequest<{ id: string, name: string }[]>).result
        transaction.objectStore('documents').get(projects.find(p => p.name === name)!.id).onsuccess = (found) => {
          text = (found.target as IDBRequest<{ text: string }>).result.text
        }
      }
      transaction.oncomplete = () => {
        database.close()
        resolve(text)
      }
      transaction.onerror = () => reject(transaction.error)
    }
  }), name)
}

const backupOf = (...documents: unknown[]) => JSON.stringify({ format: 'cascade.backup', formatVersion: 1, documents })

test('a backup imported in the workspace restores its projects and stays on the listing', async ({ page }) => {
  await page.goto('/app')
  await expect(page.getByText('No projects yet')).toBeVisible()
  await importFile(page, 'backup.json', backupOf(JSON.parse(WALLET)))
  await expect(page.getByText('Restored 1 project from the backup.')).toBeVisible()
  await expect(page).toHaveURL(/\/app$/)
  await expect(page.getByRole('list', { name: 'Projects' }).getByRole('listitem')).toHaveCount(1)
})

test('restoring a backup whose projects already exist adds independent copies and says so', async ({ page }) => {
  await page.goto('/app')
  await importFile(page, 'backup.json', backupOf(JSON.parse(WALLET)))
  await expect(page.getByText('Restored 1 project from the backup.')).toBeVisible()

  await importFile(page, 'backup-again.json', backupOf(JSON.parse(WALLET)))
  await expect(page.getByText('Restored 1 project from the backup (1 copy because the id exists).')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Projects' }).getByRole('listitem')).toHaveCount(2)
})

test('a backup with no projects restores nothing and says so', async ({ page }) => {
  await page.goto('/app')
  await importFile(page, 'empty-backup.json', backupOf())
  await expect(page.getByText('The backup holds no projects.')).toBeVisible()
  await expect(page.getByText('No projects yet')).toBeVisible()
})

test('a backup dropped on the workspace is restored', async ({ page }) => {
  await page.goto('/app')
  await expect(page.getByText('No projects yet')).toBeVisible()
  const dataTransfer = await page.evaluateHandle((text) => {
    const transfer = new DataTransfer()
    transfer.items.add(new File([text], 'dropped-backup.json', { type: 'application/json' }))
    return transfer
  }, backupOf(JSON.parse(WALLET)))
  await page.locator('main').dispatchEvent('drop', { dataTransfer })
  await expect(page.getByText('Restored 1 project from the backup.')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Projects' }).getByRole('listitem')).toHaveCount(1)
})

test('a backup from a newer format version is refused with an upgrade message and stores nothing', async ({ page }) => {
  await page.goto('/app')
  await importFile(page, 'future.json', JSON.stringify({ format: 'cascade.backup', formatVersion: 99, documents: [JSON.parse(WALLET)] }))
  await expect(page.getByRole('alert').filter({ hasText: 'future.json' })).toContainText('newer version of Cascade')
  await expect(page.getByText('No projects yet')).toBeVisible()
})

test('an entry over the single-document size limit fails on its own and the rest restore', async ({ page }) => {
  await page.goto('/app')
  const oversized = { ...JSON.parse(WALLET) as Record<string, unknown>, name: 'Oversized', notes: 'x'.repeat(5 * 1024 * 1024 + 1) }
  await importFile(page, 'mixed.json', backupOf(JSON.parse(WALLET), oversized))
  const report = page.getByRole('alert').filter({ hasText: 'could not be restored' })
  await expect(report).toContainText('Oversized:')
  await expect(report).toContainText('larger than 5 MB')
  await expect(page.getByRole('list', { name: 'Projects' }).getByRole('listitem')).toHaveCount(1)
})

test('Clear all data is available after a client-side navigation from an open project', async ({ page }) => {
  await openTemplate(page, 'Digital Wallet')
  await fromMore(page, 'Settings')
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
  // The project's edit lock is released shortly after the navigation; this tab's own lock must
  // not leave the button disabled with a message about another tab.
  await expect(page.getByRole('button', { name: 'Clear all data…' })).toBeEnabled({ timeout: 10_000 })
})

test('clearing removes saved panel sizes and keeps unrelated keys', async ({ page }) => {
  await page.goto('/app/settings')
  // reka-ui's SplitterGroup saves panel sizes under reka:cascade:*. Earlier builds wrote them on
  // the retired Code scaffold page, so browsers can still hold them.
  await page.evaluate(() => {
    localStorage.setItem('reka:cascade:layout:generate', '[22,56,22]')
    localStorage.setItem('unrelated', 'kept')
  })
  await page.reload()
  await page.getByRole('button', { name: 'Clear all data…' }).click()
  const dialog = page.getByRole('alertdialog')
  await dialog.getByRole('textbox').fill('clear all data')
  await dialog.getByRole('button', { name: 'Clear all data' }).click()
  await expect(page.getByText('Cleared all Cascade data from this browser.')).toBeVisible()

  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['unrelated'])
})

test('a deeply nested single document is refused with the document limit and wording', async ({ page }) => {
  await page.goto('/app')
  const nested = (levels: number) => `${'['.repeat(levels)}${']'.repeat(levels)}`
  const cases = [
    ['deep-document.json', `{"format":"cascade.architecture","pad":${nested(40)}}`],
    // Within the backup envelope's two extra levels, yet not a backup, so the document limit holds.
    ['deep-by-two.json', `{"format":"cascade.architecture","pad":${nested(33)}}`],
    // A file that claims to be a backup but nests too deeply is refused by the same document import.
    ['deep-backup.json', `{"format":"cascade.backup","formatVersion":1,"documents":[${nested(40)}]}`],
  ] as const
  for (const [fileName, contents] of cases) {
    await importFile(page, fileName, contents)
    const alert = page.getByRole('alert').filter({ hasText: fileName })
    await expect(alert).toContainText('The file nests data more than 32 levels deep, which no Cascade document does.')
    await expect(alert).not.toContainText('34 levels')
  }
  await expect(page.getByText('No projects yet')).toBeVisible()
})

test('a backup of only damaged projects downloads nothing and says why', async ({ page }) => {
  await openTemplate(page, 'Flash Sale')
  await page.goto('/app/settings')
  await expect(usageTable(page).getByRole('rowheader', { name: 'Flash Sale' })).toBeVisible()
  await replaceStoredText(page, 'Flash Sale', () => '{ not json')

  let downloads = 0
  page.on('download', () => downloads++)
  await page.getByRole('button', { name: 'Back up all projects' }).click()
  await expect(page.getByText(/Nothing was backed up: every project is damaged \(Flash Sale\)/)).toBeVisible()
  expect(downloads).toBe(0)
})

// What a tab that stayed open during an update finds once another tab has saved with the new version.
test('a project saved by a newer version is not called damaged, and no older design replaces it', async ({ page }) => {
  await openTemplate(page, 'Digital Wallet')
  await openTemplate(page, 'Flash Sale')
  const address = page.url()
  await page.goto('/app/settings')
  await expect(usageTable(page).getByRole('rowheader', { name: 'Flash Sale' })).toBeVisible()
  const text = await replaceStoredText(page, 'Flash Sale', stored => stored.replace(/"schemaVersion": ?\d+/, '"schemaVersion": 99'))
  expect(text).toContain('99')

  const saved = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Back up all projects' }).click()
  const backup = readFileSync(await (await saved).path(), 'utf8')
  expect(backup).toContain('Digital Wallet')
  expect(backup).not.toContain('Flash Sale')
  await expect(page.getByText('Left out 1 project saved by a newer version of Cascade: Flash Sale. Reload the page to get the latest version, then back up again.')).toBeVisible()

  for (const mode of ['design', 'simulate']) {
    await page.goto(address.replace(/design$/, mode))
    const message = page.getByRole('alert').filter({ hasText: 'This project needs a newer version of Cascade' })
    await expect(message).toContainText('it is not damaged')
    await expect(message.getByRole('button', { name: /restore/i })).toHaveCount(0)
    await expect(message.getByRole('button', { name: 'Reload page' })).toBeVisible()
  }
  await page.goto(address)
  const exported = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export project' }).click()
  expect(readFileSync(await (await exported).path(), 'utf8')).toBe(text)

  // Reload loads the page again. Here it runs the same version, so the message stays.
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Reload page' }).click()])
  await expect(page.getByText('This project needs a newer version of Cascade')).toBeVisible()
  expect(await storedText(page, 'Flash Sale')).toBe(text)
})

test('a refused clear keeps the motion preference', async ({ page }) => {
  await page.goto('/app/settings')
  await page.getByRole('radio', { name: 'Reduce motion' }).check()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
  await page.getByRole('button', { name: 'Clear all data…' }).click()
  const dialog = page.getByRole('alertdialog')
  await dialog.getByRole('textbox').fill('clear all data')

  // A project opens in another tab after the dialog was opened here.
  const other = await page.context().newPage()
  await openTemplate(other, 'Digital Wallet')

  await dialog.getByRole('button', { name: 'Clear all data' }).click()
  await expect(page.getByText('A project is open in another tab. Close it, then try again.')).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Reduce motion' })).toBeChecked()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
  await page.reload()
  await expect(page.getByRole('radio', { name: 'Reduce motion' })).toBeChecked()

  await other.goto('/app')
  await expect(other.getByRole('list', { name: 'Projects' }).getByRole('listitem')).toHaveCount(1)
})
