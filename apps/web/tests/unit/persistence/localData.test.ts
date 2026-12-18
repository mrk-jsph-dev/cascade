import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createBlankDocument, serializeDocument } from '@cascade/model'
import { openDatabase, type CascadeDatabase } from '~/persistence/db'
import { clearLocalData, clearLocalPreferences, countOpenProjects, type KeyValueStorage } from '~/persistence/localData'
import { projectLockName } from '~/persistence/locks'
import { ProjectRepository } from '~/persistence/projectRepository'
import { RunRepository } from '~/persistence/runRepository'
import { setSetting } from '~/persistence/settings'

/** In-memory Storage with the same index-based key access as localStorage. */
class MemoryStorage implements KeyValueStorage {
  readonly items = new Map<string, string>()
  get length(): number {
    return this.items.size
  }

  key(index: number): string | null {
    return [...this.items.keys()][index] ?? null
  }

  removeItem(key: string): void {
    this.items.delete(key)
  }
}

let db: CascadeDatabase
let counter = 0

beforeEach(async () => {
  db = openDatabase(`local-data-${++counter}`)
  await db.open()
})

afterEach(async () => {
  db.close()
  await db.delete()
})

function storageWith(...keys: string[]): MemoryStorage {
  const storage = new MemoryStorage()
  for (const key of keys) storage.items.set(key, '1')
  return storage
}

describe('clearLocalPreferences', () => {
  it('removes Cascade and Cascade panel-size keys and keeps everything else', () => {
    const storage = storageWith(
      'cascade:motion', 'cascade:studio:minimap', 'cascade:advanced:node-a', 'reka:cascade:layout:design',
      'other-app', 'reka:someone-else', 'cascadeish',
    )
    expect(clearLocalPreferences(storage)).toBe(4)
    expect([...storage.items.keys()]).toEqual(['other-app', 'reka:someone-else', 'cascadeish'])
  })

  it('removes adjacent matching keys without skipping any', () => {
    const storage = storageWith('cascade:a', 'cascade:b', 'cascade:c')
    expect(clearLocalPreferences(storage)).toBe(3)
    expect(storage.length).toBe(0)
  })
})

describe('clearLocalData', () => {
  it('empties every table and the preferences, and the database stays usable', async () => {
    const provenance = { app: '0.1.0', engine: '0.1.0' }
    const repo = new ProjectRepository(db, { provenance })
    const project = await repo.create(createBlankDocument({ name: 'Shop', style: 'microservices', provenance }))
    await repo.checkpoint(project.id, 'Keep')
    await setSetting(db, 'persistenceRequested', true)
    const storage = storageWith('cascade:motion', 'unrelated')

    await clearLocalData(db, storage)

    for (const table of db.tables) expect(await table.count(), table.name).toBe(0)
    expect([...storage.items.keys()]).toEqual(['unrelated'])
    await repo.create(createBlankDocument({ name: 'After', style: 'microservices', provenance }))
    expect(await repo.count()).toBe(1)
  })

  it('also removes saved runs and their metric chunks', async () => {
    const provenance = { app: '0.1.0', engine: '0.1.0' }
    const doc = createBlankDocument({ name: 'Runs', style: 'microservices', provenance })
    const project = await new ProjectRepository(db, { provenance }).create(doc)
    await new RunRepository(db).save({
      id: 'r1', projectId: project.id, createdAt: doc.createdAt, pinned: true, scenarioId: 'baseline', scenarioName: 'Baseline',
      seed: 42, engineVersion: '0.1.0', document: serializeDocument(doc), summary: {} as never,
    }, new ArrayBuffer(64), new ArrayBuffer(28))
    expect(await db.runs.count()).toBe(1)
    expect(await db.runChunks.count()).toBeGreaterThan(0)

    await clearLocalData(db, undefined)

    expect(await db.runs.count()).toBe(0)
    expect(await db.runChunks.count()).toBe(0)
  })

  it('works without localStorage', async () => {
    await setSetting(db, 'backupReminderSnooze', { at: '2026-12-17T00:00:00.000Z', totalSaves: 3 })
    await clearLocalData(db, undefined)
    expect(await db.settings.count()).toBe(0)
  })
})

describe('countOpenProjects', () => {
  it('counts held project locks only', async () => {
    const manager = { query: async () => ({ held: [{ name: projectLockName('a') }, { name: projectLockName('b') }, { name: 'other' }, {}] }) }
    expect(await countOpenProjects(manager)).toBe(2)
  })

  it('is zero when nothing is held, and null without the Web Locks API', async () => {
    expect(await countOpenProjects({ query: async () => ({}) })).toBe(0)
    expect(await countOpenProjects(null)).toBeNull()
  })
})
