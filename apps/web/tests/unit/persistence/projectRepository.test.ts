import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createBlankDocument, serializeDocument, type CascadeDocument } from '@cascade/model'
import { recordedDesigns } from '~/studio/designArea'
import { designCounts } from '~/utils/designCounts'
import { openDatabase, type CascadeDatabase } from '~/persistence/db'
import {
  AUTOSAVE_REVISION_INTERVAL_MS, MAX_AUTOSAVE_REVISIONS, MAX_BACKUP_REVISIONS, MAX_PLAN_REVISIONS, ProjectRepository, suffixedName,
} from '~/persistence/projectRepository'

const require = createRequire(import.meta.url)
const readShared = (path: string) => readFileSync(require.resolve(`@cascade/model/${path}`), 'utf8')

const provenance = { app: '0.1.0', engine: '0.1.0' }
let db: CascadeDatabase
let clock: number
let repo: ProjectRepository
let counter = 0

beforeEach(async () => {
  db = openDatabase(`test-${++counter}`)
  await db.open()
  clock = Date.parse('2026-12-15T10:00:00Z')
  repo = new ProjectRepository(db, { provenance, now: () => new Date(clock) })
})

afterEach(async () => {
  db.close()
  await db.delete()
})

function blank(name = 'Shop', id = `p${counter}-${name}`): CascadeDocument {
  return createBlankDocument({ id, name, style: 'microservices', provenance, now: new Date(clock) })
}

describe('ProjectRepository', () => {
  it('creates, lists and opens a project', async () => {
    const doc = blank()
    const project = await repo.create(doc)
    expect(project).toMatchObject({ id: doc.id, name: 'Shop', nodeCount: 0, schemaVersion: 7 })
    expect(project.sizeBytes).toBe(serializeDocument(doc).length)
    expect(await repo.list()).toEqual([project])
    expect(await repo.open(doc.id)).toEqual({ status: 'ok', project, document: doc, migratedFrom: null })
  })

  it.each([
    ['cloud-only', ['cloud'], /^2 cloud services · 1 page$/],
    ['pipeline-only', ['pipeline'], /^3 pipeline stages · 1 page$/],
    ['delivery', ['architecture', 'cloud', 'pipeline'], /component.*connection.*cloud service.*pipeline stage/],
  ])('records which designs %s holds, and counts only those', async (name, designs, counts) => {
    const doc = JSON.parse(readShared(`fixtures/readiness/${name}.cascade.json`)) as CascadeDocument
    const project = await repo.create(doc)
    expect(project.designs).toEqual(designs)
    expect(designCounts(doc)).toMatch(counts)
    // A project saved before the designs were recorded is read from its counts.
    expect(recordedDesigns({ ...project, designs: undefined })).toEqual(designs)
  })

  it('refuses to create a project whose id exists', async () => {
    await repo.create(blank())
    await expect(repo.create(blank())).rejects.toThrow(/already exists/)
  })

  it('lists projects by last save, newest first', async () => {
    const a = blank('A')
    const b = blank('B')
    await repo.create(a)
    await repo.create(b)
    clock += 1000
    await repo.save({ ...a, updatedAt: new Date(clock).toISOString() })
    expect((await repo.list()).map(p => p.name)).toEqual(['A', 'B'])
  })

  it('reports a missing project', async () => {
    expect(await repo.open('nope')).toEqual({ status: 'missing' })
  })

  it('keeps autosave revisions spaced and bounded', async () => {
    const doc = blank()
    await repo.create(doc)
    await repo.save({ ...doc, name: 'a' })
    await repo.save({ ...doc, name: 'b' })
    expect(await repo.revisions(doc.id)).toHaveLength(1)
    for (let i = 0; i < MAX_AUTOSAVE_REVISIONS + 5; i++) {
      clock += AUTOSAVE_REVISION_INTERVAL_MS
      await repo.save({ ...doc, name: `v${i}` })
    }
    const revisions = await repo.revisions(doc.id)
    expect(revisions).toHaveLength(MAX_AUTOSAVE_REVISIONS)
    expect(JSON.parse(revisions[0]!.text).name).toBe(`v${MAX_AUTOSAVE_REVISIONS + 3}`)
  })

  it('keeps the state from before a break in editing, with the time it was saved', async () => {
    const doc = blank()
    await repo.create(doc)
    const names = async () => (await repo.revisions(doc.id)).map(r => JSON.parse(r.text).name as string)
    clock += 1000
    await repo.save({ ...doc, name: 'first edit' })
    expect(await names()).toEqual(['Shop'])
    clock += 60_000
    await repo.save({ ...doc, name: 'end of day' })
    const endOfDay = new Date(clock).toISOString()
    expect(await names()).toEqual(['Shop'])
    clock += 24 * 3600_000
    await repo.save({ ...doc, name: 'next morning' })
    expect(await names()).toEqual(['end of day', 'Shop'])
    expect(Date.parse((await repo.versions(doc.id))[0]!.savedAt)).toBe(Date.parse(endOfDay))
  })

  it('does not keep a state twice', async () => {
    const doc = blank()
    await repo.create(doc)
    await repo.checkpoint(doc.id, 'Mine')
    await repo.save({ ...doc, name: 'edited' })
    expect((await repo.versions(doc.id)).map(v => v.kind)).toEqual(['checkpoint'])
  })

  it('lists versions without their text and reads one, upgraded in memory', async () => {
    const v1 = readShared('fixtures/full.v1.cascade.json')
    const doc = JSON.parse(readShared('fixtures/full.cascade.json')) as CascadeDocument
    await repo.create(doc)
    const id = (await db.revisions.add({ projectId: doc.id, kind: 'backup', label: 'Old', savedAt: '2026-12-01T00:00:00Z', schemaVersion: 1, text: v1 }))!
    const [version] = await repo.versions(doc.id)
    expect(version).toEqual({ id, projectId: doc.id, kind: 'backup', label: 'Old', savedAt: '2026-12-01T00:00:00Z', schemaVersion: 1, sizeBytes: new TextEncoder().encode(v1).length })
    expect(await repo.readVersion(id)).toEqual({ ok: true, document: doc })
    expect((await db.revisions.get(id))!.text).toBe(v1)
  })

  it('reports a damaged version and one that is gone', async () => {
    const doc = blank()
    await repo.create(doc)
    const { id } = await repo.checkpoint(doc.id, 'c')
    await db.revisions.update(id!, { text: '{' })
    expect(await repo.readVersion(id!)).toMatchObject({ ok: false })
    await repo.deleteVersion(id!)
    expect(await repo.versions(doc.id)).toEqual([])
    await expect(repo.readVersion(id!)).rejects.toThrow(/no longer exists/)
    await expect(repo.nameVersion(id!, 'x')).rejects.toThrow(/no longer exists/)
  })

  it('keeps an automatic version for good once it is named', async () => {
    const doc = blank()
    await repo.create(doc)
    await repo.save({ ...doc, name: 'edited' })
    const [automatic] = await repo.versions(doc.id)
    await repo.nameVersion(automatic!.id, ' Good one ')
    await repo.nameVersion(automatic!.id, 'Good one')
    for (let i = 0; i < MAX_AUTOSAVE_REVISIONS + 3; i++) {
      clock += AUTOSAVE_REVISION_INTERVAL_MS
      await repo.save({ ...doc, name: `v${i}` })
    }
    const versions = await repo.versions(doc.id)
    expect(versions).toHaveLength(MAX_AUTOSAVE_REVISIONS + 1)
    expect(versions.at(-1)).toMatchObject({ id: automatic!.id, kind: 'checkpoint', label: 'Good one', savedAt: automatic!.savedAt })
  })

  it('keeps checkpoints regardless of the autosave limit', async () => {
    const doc = blank()
    await repo.create(doc)
    const checkpoint = await repo.checkpoint(doc.id, '  Before refactor  ')
    for (let i = 0; i < MAX_AUTOSAVE_REVISIONS + 2; i++) {
      clock += AUTOSAVE_REVISION_INTERVAL_MS
      await repo.save(doc)
    }
    expect((await repo.revisions(doc.id)).filter(r => r.kind === 'checkpoint')).toEqual([checkpoint])
    expect(checkpoint.label).toBe('Before refactor')
  })

  it('migrates an older stored document and keeps the original as a backup', async () => {
    const v0 = readShared('fixtures/full.v0.cascade.json')
    const current = readShared('fixtures/full.cascade.json')
    const doc = JSON.parse(current) as CascadeDocument
    await repo.create(doc)
    await db.documents.update(doc.id, { text: v0 })

    const opened = await repo.open(doc.id)
    expect(opened).toMatchObject({ status: 'ok', migratedFrom: 0 })
    expect((await db.documents.get(doc.id))!.text).toBe(current)
    const [backup] = await repo.revisions(doc.id)
    expect(backup).toMatchObject({ kind: 'backup', schemaVersion: 0, text: v0 })
    expect((await repo.open(doc.id))).toMatchObject({ status: 'ok', migratedFrom: null })
  })

  it('upgrades a version 1 project, keeping its style as inherited and the original as a backup', async () => {
    const v1 = readShared('fixtures/full.v1.cascade.json')
    const current = readShared('fixtures/full.cascade.json')
    const doc = JSON.parse(current) as CascadeDocument
    await repo.create(doc)
    await db.documents.update(doc.id, { text: v1 })
    await db.projects.update(doc.id, { schemaVersion: 1 })

    const opened = await repo.open(doc.id)
    expect(opened).toMatchObject({ status: 'ok', migratedFrom: 1 })
    if (opened.status !== 'ok') return
    expect(opened.document.style).toBe((JSON.parse(v1) as { style: string }).style)
    expect(opened.document.design.system.styleDecision).toEqual({ status: 'proposed', source: 'inherited' })
    expect((await db.documents.get(doc.id))!.text).toBe(current)
    expect((await db.projects.get(doc.id))!.schemaVersion).toBe(7)
    const [backup] = await repo.revisions(doc.id)
    expect(backup).toMatchObject({ kind: 'backup', schemaVersion: 1, text: v1, label: 'Before upgrade from schema version 1' })
  })

  it('offers the newest valid revision when the stored document is damaged', async () => {
    const doc = blank()
    await repo.create(doc)
    await repo.save({ ...doc, name: 'Good' })
    clock += AUTOSAVE_REVISION_INTERVAL_MS
    await repo.save({ ...doc, name: 'Later' })
    await db.documents.update(doc.id, { text: '{"format":"cascade.architecture","schemaVersion":1}' })

    const opened = await repo.open(doc.id)
    expect(opened.status).toBe('damaged')
    if (opened.status !== 'damaged') return
    expect(opened.error.code).toBe('schema')
    expect(JSON.parse(opened.recoverable!.text).name).toBe('Good')

    const restored = await repo.restore(opened.recoverable!.id!)
    expect(restored).toMatchObject({ ok: true })
    expect(await repo.open(doc.id)).toMatchObject({ status: 'ok', document: { name: 'Good' } })
    const backups = (await repo.revisions(doc.id)).filter(r => r.kind === 'backup')
    expect(backups[0]!.text).toContain('"schemaVersion":1}')
  })

  it('calls a document of a newer version newer, not damaged, and offers no older revision', async () => {
    const doc = blank()
    await repo.create(doc)
    await repo.checkpoint(doc.id, 'Older')
    const text = JSON.stringify({ ...doc, schemaVersion: 99 })
    await db.documents.update(doc.id, { text })

    expect(await repo.open(doc.id)).toEqual({ status: 'newer' })
    expect((await repo.export(doc.id)).text).toBe(text)
    expect((await db.documents.get(doc.id))!.text).toBe(text)

    // A version that never existed is damage: the older revision is offered.
    await db.documents.update(doc.id, { text: JSON.stringify({ ...doc, schemaVersion: 'x' }) })
    expect(await repo.open(doc.id)).toMatchObject({ status: 'damaged', error: { code: 'unsupported-version' }, recoverable: { label: 'Older' } })
  })

  it('remembers the design of each generated plan, up to a limit, and keeps other versions', async () => {
    const doc = blank()
    await repo.create(doc)
    await repo.checkpoint(doc.id, 'Mine')
    for (let i = 0; i < MAX_PLAN_REVISIONS + 3; i++) {
      clock += 1000
      await repo.recordPlan({ ...doc, description: `v${i}` }, 'Full plan')
    }
    const versions = await repo.versions(doc.id)
    const plans = versions.filter(v => v.kind === 'plan')
    expect(plans).toHaveLength(MAX_PLAN_REVISIONS)
    expect(versions.filter(v => v.kind === 'checkpoint')).toHaveLength(1)
    const newest = await repo.readVersion(plans[0]!.id)
    expect(newest.ok && newest.document.description).toBe(`v${MAX_PLAN_REVISIONS + 2}`)
  })

  it('updates the time instead of remembering the same design twice in a row', async () => {
    const doc = blank()
    await repo.create(doc)
    await repo.recordPlan(doc, 'Full plan')
    clock += 60_000
    await repo.recordPlan(doc, 'Change plan')
    const versions = await repo.versions(doc.id)
    expect(versions).toHaveLength(1)
    expect(versions[0]).toMatchObject({ kind: 'plan', label: 'Change plan', savedAt: new Date(clock).toISOString() })
  })

  it('refuses to remember a design whose project is not stored, and leaves nothing behind', async () => {
    const doc = blank()
    await expect(repo.recordPlan(doc, 'Full plan')).rejects.toThrow(/not saved/)
    expect(await db.revisions.count()).toBe(0)
    await repo.create(doc)
    await repo.recordPlan(doc, 'Full plan')
    await repo.delete(doc.id)
    expect(await db.revisions.count()).toBe(0)
  })

  it('bounds the number of backups', async () => {
    const doc = blank()
    await repo.create(doc)
    const checkpoint = await repo.checkpoint(doc.id, 'c')
    for (let i = 0; i < MAX_BACKUP_REVISIONS + 3; i++) await repo.restore(checkpoint.id!)
    expect((await repo.revisions(doc.id)).filter(r => r.kind === 'backup')).toHaveLength(MAX_BACKUP_REVISIONS)
  })

  it('duplicates a project under a new id', async () => {
    const doc = JSON.parse(readShared('examples/ecommerce.cascade.json')) as CascadeDocument
    await repo.create(doc)
    const copy = await repo.duplicate(doc.id)
    expect(copy.id).not.toBe(doc.id)
    expect(copy.name).toBe('E-commerce Platform (copy)')
    expect(copy.nodeCount).toBe(doc.nodes.length)
    expect(await repo.count()).toBe(2)
  })

  it('imports a document, keeping its id unless it is taken', async () => {
    const text = readShared('examples/wallet.cascade.json')
    const first = await repo.import(text)
    expect(first).toMatchObject({ ok: true, idChanged: false, migratedFrom: null, project: { id: 'example-wallet' } })
    const second = await repo.import(text)
    expect(second).toMatchObject({ ok: true, idChanged: true })
    if (second.ok) expect(second.project.id).toMatch(/^[0-9A-Z]{26}$/)
    expect(await repo.count()).toBe(2)
  })

  it('rejects invalid imports without storing anything', async () => {
    expect(await repo.import('{"nope":1}')).toMatchObject({ ok: false, error: { code: 'not-cascade' } })
    expect(await repo.count()).toBe(0)
  })

  it('exports the stored text with a file name', async () => {
    const doc = blank('Orders: v2')
    await repo.create(doc)
    expect(await repo.export(doc.id)).toEqual({ fileName: 'orders-v2.cascade.json', text: serializeDocument(doc) })
  })

  it('deletes a project and everything it owns', async () => {
    const doc = blank()
    const other = blank('Other')
    await repo.create(doc)
    await repo.create(other)
    await repo.checkpoint(doc.id, 'c')
    await db.runs.add({ id: 'r1', projectId: doc.id, createdAt: '', pinned: false, sizeBytes: 0 })
    await db.runChunks.add({ runId: 'r1', projectId: doc.id, kind: 'metrics', seq: 0, data: new ArrayBuffer(4) })

    await repo.delete(doc.id)

    expect((await repo.list()).map(p => p.id)).toEqual([other.id])
    expect(await db.documents.count()).toBe(1)
    expect(await db.revisions.count()).toBe(0)
    expect(await db.runs.count()).toBe(0)
    expect(await db.runChunks.count()).toBe(0)
  })

  it('deletes all projects but keeps settings', async () => {
    await repo.create(blank('A'))
    await repo.create(blank('B'))
    await db.settings.put({ key: 'persistenceRequested', value: true })
    await repo.deleteAll()
    expect(await repo.count()).toBe(0)
    expect(await db.settings.count()).toBe(1)
  })

  it.each(['save', 'checkpoint', 'backupCurrent'] as const)('changes nothing when the storage is full during %s', async (action) => {
    const doc = blank()
    await repo.create(doc)
    clock += AUTOSAVE_REVISION_INTERVAL_MS
    await repo.save({ ...doc, name: 'Second' })
    clock += AUTOSAVE_REVISION_INTERVAL_MS
    const stored = async () => [await db.projects.toArray(), await db.documents.toArray(), await db.revisions.toArray()]
    const before = await stored()
    // A save writes the document last, after the version and the project; the others only add a version.
    const full = () => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    }
    const event = action === 'save' ? db.documents.hook('updating') : db.revisions.hook('creating')
    event.subscribe(full)
    const run = {
      save: () => repo.save({ ...doc, name: 'Third' }),
      checkpoint: () => repo.checkpoint(doc.id, 'Baseline'),
      backupCurrent: () => repo.backupCurrent(doc.id, 'Before restoring'),
    }[action]
    await expect(run()).rejects.toThrow(/quota/i)
    event.unsubscribe(full)
    expect(await stored()).toEqual(before)
  })

  it('rolls back a failed save', async () => {
    const doc = blank()
    await repo.create(doc)
    await expect(repo.save({ ...doc, id: 'unknown' })).rejects.toThrow(/does not exist/)
    expect(await db.documents.count()).toBe(1)
    expect(await db.projects.get('unknown')).toBeUndefined()
  })
})

describe('suffixedName', () => {
  it('keeps names within the 80-character limit', () => {
    expect(suffixedName('Shop', ' (copy)')).toBe('Shop (copy)')
    const long = suffixedName('x'.repeat(80), ' (copy)')
    expect(long).toHaveLength(80)
    expect(long.endsWith('… (copy)')).toBe(true)
  })
})
