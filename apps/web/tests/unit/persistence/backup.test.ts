import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createBlankDocument, MAX_BACKUP_DOCUMENTS, readBackup, serializeBackup, serializeDocument, type CascadeDocument } from '@cascade/model'
import { openDatabase, type CascadeDatabase } from '~/persistence/db'
import { ProjectRepository } from '~/persistence/projectRepository'
import { RunRepository } from '~/persistence/runRepository'

const require = createRequire(import.meta.url)
const readShared = (path: string) => readFileSync(require.resolve(`@cascade/model/${path}`), 'utf8')

const provenance = { app: '0.1.0', engine: '0.1.0' }
let db: CascadeDatabase
let clock: number
let repo: ProjectRepository
let counter = 0

beforeEach(async () => {
  db = openDatabase(`backup-${++counter}`)
  await db.open()
  clock = Date.parse('2026-12-16T10:00:00Z')
  repo = new ProjectRepository(db, { provenance, now: () => new Date(clock) })
})

afterEach(async () => {
  db.close()
  await db.delete()
})

function blank(name: string, id = `p${counter}-${name}`): CascadeDocument {
  return createBlankDocument({ id, name, style: 'microservices', provenance, now: new Date(clock) })
}

async function entriesOf(text: string) {
  const read = await readBackup(text)
  if (!read.ok) throw new Error(read.error.message)
  return read.entries
}

describe('ProjectRepository.backup', () => {
  it('holds every current document, newest first, under a dated file name', async () => {
    await repo.create(blank('Older'))
    clock += 60_000
    const newer = { ...blank('Newer'), updatedAt: new Date(clock).toISOString() }
    await repo.create(newer)

    const backup = await repo.backup()
    expect(backup).toMatchObject({ files: [{ fileName: 'cascade-backup-2026-12-16.json' }], included: 2, skipped: [], newer: [] })
    const entries = await entriesOf(backup.files[0]!.text)
    expect(entries.map(entry => entry.name)).toEqual(['Newer', 'Older'])
  })

  it('leaves out damaged documents and names them', async () => {
    await repo.create(blank('Good'))
    const bad = await repo.create(blank('Bad'))
    await db.documents.update(bad.id, { text: '{ not json' })

    const backup = await repo.backup()
    expect(backup.included).toBe(1)
    expect(backup.skipped).toEqual(['Bad'])
  })

  it('names projects of a newer version apart from damaged ones', async () => {
    await repo.create(blank('Good'))
    const bad = await repo.create(blank('Bad'))
    const newer = await repo.create(blank('Newer'))
    await db.documents.update(bad.id, { text: '{ not json' })
    await db.documents.update(newer.id, { text: JSON.stringify({ format: 'cascade.architecture', schemaVersion: 99 }) })

    expect(await repo.backup()).toMatchObject({ included: 1, skipped: ['Bad'], newer: ['Newer'] })
  })

  it('reports every project as skipped, with nothing included, when all are damaged', async () => {
    const first = await repo.create(blank('First'))
    const second = await repo.create(blank('Second'))
    await db.documents.update(first.id, { text: '{ not json' })
    await db.documents.update(second.id, { text: JSON.stringify({ format: 'cascade.architecture' }) })

    const backup = await repo.backup()
    expect(backup.included).toBe(0)
    expect(backup.skipped.sort()).toEqual(['First', 'Second'])
  })

  it('splits more projects than one file holds into numbered parts that each restore', async () => {
    const total = MAX_BACKUP_DOCUMENTS + 1
    await db.transaction('rw', db.projects, db.documents, async () => {
      for (let index = 0; index < total; index++) {
        const document = blank(`Project ${String(index).padStart(3, '0')}`, `bulk-${index}`)
        const text = serializeDocument(document)
        await db.projects.add({ id: document.id, name: document.name, description: document.description, style: document.style, schemaVersion: document.schemaVersion, createdAt: document.createdAt, updatedAt: document.updatedAt, sizeBytes: text.length } as never)
        await db.documents.add({ projectId: document.id, text, savedAt: document.updatedAt })
      }
    })

    const backup = await repo.backup()
    expect(backup.included).toBe(total)
    expect(backup.skipped).toEqual([])
    expect(backup.files.map(file => file.fileName)).toEqual([
      'cascade-backup-2026-12-16-part-1-of-2.json',
      'cascade-backup-2026-12-16-part-2-of-2.json',
    ])
    const parts = await Promise.all(backup.files.map(file => entriesOf(file.text)))
    expect(parts.map(entries => entries.length)).toEqual([MAX_BACKUP_DOCUMENTS, 1])

    await repo.deleteAll()
    let restored = 0
    for (const entries of parts) restored += (await repo.restoreBackup(entries)).restored.length
    expect(restored).toBe(total)
    expect(await repo.count()).toBe(total)
  }, 60_000)

  it('is empty when there are no projects', async () => {
    const backup = await repo.backup()
    expect(backup.included).toBe(0)
    expect(await entriesOf(backup.files[0]!.text)).toEqual([])
  })
})

describe('ProjectRepository.restoreBackup', () => {
  it('restores into an empty browser with the original ids and bytes', async () => {
    const wallet = readShared('examples/wallet.cascade.json')
    const text = serializeBackup([JSON.parse(wallet) as CascadeDocument], { provenance })
    const result = await repo.restoreBackup(await entriesOf(text))
    expect(result).toMatchObject({ copies: 0, migrated: 0, failed: [] })
    expect(result.restored).toHaveLength(1)
    const stored = await db.documents.get(result.restored[0]!.id)
    expect(stored?.text).toBe(wallet)
  })

  it('restores a backup made by backup() after clearing, completing the round trip', async () => {
    await repo.create(blank('One'))
    await repo.create(blank('Two'))
    const before = await db.documents.toArray()
    const backup = await repo.backup()
    await repo.deleteAll()

    const result = await repo.restoreBackup(await entriesOf(backup.files[0]!.text))
    expect(result.restored.map(project => project.name).sort()).toEqual(['One', 'Two'])
    expect((await db.documents.toArray()).map(record => record.text).sort()).toEqual(before.map(record => record.text).sort())
  })

  it('makes copies of projects whose id exists, including repeats within the backup', async () => {
    const existing = blank('Shop')
    await repo.create(existing)
    const text = serializeBackup([existing, existing], { provenance })

    const result = await repo.restoreBackup(await entriesOf(text))
    expect(result.copies).toBe(2)
    const ids = result.restored.map(project => project.id)
    expect(new Set([existing.id, ...ids]).size).toBe(3)
    expect(await repo.count()).toBe(3)
  })

  it('makes a copy for the second of two identical ids in one backup into an empty browser', async () => {
    const doc = blank('Twin')
    const result = await repo.restoreBackup(await entriesOf(serializeBackup([doc, doc], { provenance })))
    expect(result.copies).toBe(1)
    expect(result.restored[0]!.id).toBe(doc.id)
    expect(result.restored[1]!.id).not.toBe(doc.id)
  })

  it('reports invalid entries and stores the valid ones', async () => {
    const envelope = JSON.stringify({
      format: 'cascade.backup', formatVersion: 1,
      documents: [blank('Valid'), { ...blank('Invalid'), nodes: 3 }, JSON.parse(readShared('fixtures/full.v0.cascade.json'))],
    })
    const result = await repo.restoreBackup(await entriesOf(envelope))
    expect(result.restored.map(project => project.name)).toEqual(['Valid', expect.any(String)])
    expect(result.migrated).toBe(1)
    expect(result.failed).toEqual([expect.objectContaining({ index: 1, name: 'Invalid', error: expect.objectContaining({ code: 'schema' }) })])
  })

  it('stores nothing when a write fails part way', async () => {
    const docs = [blank('A'), blank('B')]
    const entries = await entriesOf(serializeBackup(docs, { provenance }))
    let writes = 0
    const add = db.documents.add.bind(db.documents)
    db.documents.add = ((record: Parameters<typeof add>[0]) => {
      if (++writes === 2) throw new DOMException('Quota exceeded', 'QuotaExceededError')
      return add(record)
    }) as typeof db.documents.add

    await expect(repo.restoreBackup(entries)).rejects.toThrow()
    expect(await repo.count()).toBe(0)
    expect(await db.documents.count()).toBe(0)
  })
})

describe('ProjectRepository.usage', () => {
  it('sums the document, revisions and runs of each project', async () => {
    const doc = blank('Measured')
    const project = await repo.create(doc)
    await repo.checkpoint(project.id, 'Checkpoint')
    const runs = new RunRepository(db)
    const run = {
      id: 'r1', projectId: project.id, createdAt: doc.createdAt, pinned: false, scenarioId: 'baseline', scenarioName: 'Baseline',
      seed: 42, engineVersion: '0.1.0', document: serializeDocument(doc), summary: {} as never,
    }
    await runs.save(run, new ArrayBuffer(100), new ArrayBuffer(28))
    const other = await repo.create(blank('Empty'))

    const usage = await repo.usage()
    const measured = usage.find(entry => entry.projectId === project.id)
    expect(measured).toEqual({
      projectId: project.id, name: 'Measured',
      documentBytes: project.sizeBytes,
      revisionCount: 1, revisionBytes: project.sizeBytes,
      runCount: 1, runBytes: project.sizeBytes + 128,
    })
    expect(usage.find(entry => entry.projectId === other.id)).toMatchObject({ revisionCount: 0, runCount: 0, runBytes: 0 })
  })

  it('ignores revisions and runs of projects that no longer exist', async () => {
    await db.revisions.add({ projectId: 'gone', kind: 'autosave', label: 'x', savedAt: '', schemaVersion: 1, text: 'abc' })
    expect(await repo.usage()).toEqual([])
  })
})

describe('backup-reminder counters', () => {
  it('count user saves only, from the first one, and survive other writes', async () => {
    const doc = blank('Counted')
    const created = await repo.create(doc)
    expect(created.savesSinceExport ?? 0).toBe(0)

    await repo.save({ ...doc, description: 'one' })
    clock += 60_000
    await repo.save({ ...doc, description: 'two' })
    const saved = await db.projects.get(doc.id)
    expect(saved).toMatchObject({ savesSinceExport: 2, unexportedSince: '2026-12-16T10:00:00.000Z' })

    await repo.checkpoint(doc.id, 'Named')
    const revision = (await repo.revisions(doc.id))[0]!
    await repo.restore(revision.id!)
    expect(await db.projects.get(doc.id)).toMatchObject({ savesSinceExport: 2, unexportedSince: '2026-12-16T10:00:00.000Z' })
  })

  it('reset for one project on export and for every included project on backup', async () => {
    const first = blank('First')
    const second = blank('Second')
    await repo.create(first)
    await repo.create(second)
    await repo.save({ ...first, description: 'x' })
    await repo.save({ ...second, description: 'y' })

    await repo.export(first.id)
    expect(await db.projects.get(first.id)).toMatchObject({ savesSinceExport: 0, unexportedSince: null })
    expect(await db.projects.get(second.id)).toMatchObject({ savesSinceExport: 1 })

    await repo.backup()
    expect(await db.projects.get(second.id)).toMatchObject({ savesSinceExport: 0, unexportedSince: null })
  })

  it('are not reset for a damaged project left out of a backup', async () => {
    const good = blank('Good')
    const bad = blank('Bad')
    await repo.create(good)
    await repo.create(bad)
    await repo.save({ ...bad, description: 'edited' })
    await db.documents.update(bad.id, { text: '{ not json' })

    await repo.backup()
    expect(await db.projects.get(bad.id)).toMatchObject({ savesSinceExport: 1 })
  })
})

describe('postponed backup reminder', () => {
  it('is cleared when a project is exported or backed up', async () => {
    const { getSetting, setSetting } = await import('~/persistence/settings')
    const doc = blank('Snoozed')
    await repo.create(doc)
    const snooze = { at: '2026-12-16T09:00:00.000Z', totalSaves: 60 }

    await setSetting(db, 'backupReminderSnooze', snooze)
    await repo.export(doc.id)
    expect(await getSetting(db, 'backupReminderSnooze')).toBeNull()

    await setSetting(db, 'backupReminderSnooze', snooze)
    await repo.backup()
    expect(await getSetting(db, 'backupReminderSnooze')).toBeNull()
  })
})
