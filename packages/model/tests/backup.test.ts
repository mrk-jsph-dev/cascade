import { describe, expect, it } from 'vitest'
import {
  BACKUP_FORMAT, backupFileName, MAX_BACKUP_BYTES, MAX_BACKUP_DOCUMENTS, MAX_IMPORT_BYTES, MAX_JSON_DEPTH, readBackup,
  serializeBackup, serializeBackups, serializeDocument, type CascadeDocument,
} from '../src'
import { readDocument, readText } from './helpers'

const provenance = { app: '1.2.3', engine: '4.5.6' }
const now = new Date('2026-12-16T10:20:30.000Z')
const wallet = (): CascadeDocument => readDocument('examples/wallet.cascade.json')
const full = (): CascadeDocument => readDocument('fixtures/full.cascade.json')

async function expectError(input: string, code: string, message?: RegExp) {
  const result = await readBackup(input)
  expect(result.ok).toBe(false)
  if (result.ok) return
  expect(result.error.code).toBe(code)
  if (message) expect(result.error.message).toMatch(message)
}

const envelope = (fields: Record<string, unknown>) => JSON.stringify({ format: BACKUP_FORMAT, formatVersion: 1, documents: [], ...fields })

describe('serializeBackup', () => {
  it('writes the envelope with provenance, time and every document', () => {
    const text = serializeBackup([wallet(), full()], { provenance, now })
    const parsed = JSON.parse(text) as Record<string, unknown>
    expect(parsed).toMatchObject({ format: 'cascade.backup', formatVersion: 1, createdAt: '2026-12-16T10:20:30.000Z', createdWith: provenance })
    expect(parsed.documents).toEqual([wallet(), full()])
    expect(text.endsWith('}\n')).toBe(true)
  })

  it('round-trips documents byte for byte through readBackup', async () => {
    const result = await readBackup(serializeBackup([wallet(), full()], { provenance, now }))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.createdAt).toBe('2026-12-16T10:20:30.000Z')
    expect(result.entries.map(entry => entry.result.ok && serializeDocument(entry.result.document)))
      .toEqual([readText('examples/wallet.cascade.json'), readText('fixtures/full.cascade.json')])
  })

  it('serializes an empty backup that reads back with no entries', async () => {
    const result = await readBackup(serializeBackup([], { provenance, now }))
    expect(result).toEqual({ ok: true, createdAt: '2026-12-16T10:20:30.000Z', entries: [] })
  })
})

describe('backupFileName', () => {
  it('uses the UTC date', () => {
    expect(backupFileName(new Date('2026-12-16T23:59:59.000Z'))).toBe('cascade-backup-2026-12-16.json')
  })
})

describe('readBackup', () => {
  it('migrates older documents inside a backup and reports their version', async () => {
    const older = JSON.parse(readText('fixtures/full.v0.cascade.json')) as unknown
    const result = await readBackup(envelope({ documents: [older] }))
    expect(result.ok && result.entries[0]?.result).toMatchObject({ ok: true, migratedFrom: 0 })
  })

  it('reports a bad entry on its own and keeps the valid ones', async () => {
    const broken = { ...wallet(), name: 'Broken one', nodes: 'nope' }
    const result = await readBackup(envelope({ documents: [wallet(), broken, 7] }))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.entries.map(entry => [entry.index, entry.name, entry.result.ok])).toEqual([
      [0, wallet().name, true],
      [1, 'Broken one', false],
      [2, null, false],
    ])
    const second = result.entries[1]!.result
    expect(!second.ok && second.error.code).toBe('schema')
    const third = result.entries[2]!.result
    expect(!third.ok && third.error.code).toBe('not-cascade')
  })

  it('applies the single-document size limit to each entry and keeps the others', async () => {
    const oversized = { ...wallet(), name: 'Too big', notes: 'x'.repeat(MAX_IMPORT_BYTES + 1) }
    const result = await readBackup(envelope({ documents: [wallet(), oversized] }))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.entries[0]!.result.ok).toBe(true)
    const second = result.entries[1]!.result
    expect(!second.ok && second.error.code).toBe('too-large')
  })

  it('truncates long entry names used in messages', async () => {
    const result = await readBackup(envelope({ documents: [{ name: 'x'.repeat(500) }] }))
    expect(result.ok && result.entries[0]?.name).toHaveLength(80)
  })

  it('rejects oversized input before parsing it', async () => {
    await expectError(`{"format":"cascade.backup","pad":"${'x'.repeat(MAX_BACKUP_BYTES)}"}`, 'too-large', /larger than 64 MB/)
  })

  it('accepts documents at the single-document depth limit but not deeper', async () => {
    // A document may nest MAX_JSON_DEPTH levels; the envelope adds two.
    const nest = (levels: number): string => `${'['.repeat(levels)}${']'.repeat(levels)}`
    const atLimit = `{"format":"cascade.backup","formatVersion":1,"documents":[${nest(MAX_JSON_DEPTH)}]}`
    expect((await readBackup(atLimit)).ok).toBe(true)
    const tooDeep = `{"format":"cascade.backup","formatVersion":1,"documents":[${nest(MAX_JSON_DEPTH + 1)}]}`
    await expectError(tooDeep, 'too-deep')
  })

  it.each(['', '{', '{"a":1,}'])('rejects invalid JSON %j', async (input) => {
    await expectError(input, 'not-json')
  })

  it.each([
    ['a single document', readText('examples/wallet.cascade.json')],
    ['an array', '[]'],
    ['null', 'null'],
    ['another format', '{"format":"something-else"}'],
  ])('reports %s as not a backup', async (_label, input) => {
    await expectError(input, 'not-backup')
  })

  it.each([undefined, 0, 1.5, '1'])('rejects format version %j', async (formatVersion) => {
    await expectError(envelope({ formatVersion }), 'invalid-backup', /format version/)
  })

  it('rejects a backup from a newer format version', async () => {
    await expectError(envelope({ formatVersion: 2 }), 'unsupported-version', /newer version/)
  })

  it.each([undefined, {}, 'x'])('rejects documents %j that are not a list', async (documents) => {
    await expectError(envelope({ documents }), 'invalid-backup', /list of documents/)
  })

  it('rejects more documents than can be restored at once', async () => {
    await expectError(envelope({ documents: Array.from({ length: MAX_BACKUP_DOCUMENTS + 1 }, () => ({})) }), 'too-many', /at most 500/)
  })

  it('treats a missing or non-string createdAt as unknown', async () => {
    const result = await readBackup(envelope({ createdAt: 5 }))
    expect(result.ok && result.createdAt).toBeNull()
  })
})

describe('serializeBackups', () => {
  const docs = (): CascadeDocument[] => [wallet(), full(), wallet(), full()]
  const size = (text: string) => new TextEncoder().encode(text).length

  it('writes one file, identical to serializeBackup, when everything fits', () => {
    expect(serializeBackups(docs(), { provenance, now })).toEqual([serializeBackup(docs(), { provenance, now })])
  })

  it('writes one empty file when there are no documents', () => {
    expect(serializeBackups([], { provenance, now })).toEqual([serializeBackup([], { provenance, now })])
  })

  it('splits by document count, keeping order', async () => {
    const parts = serializeBackups(docs(), { provenance, now, maxDocuments: 3 })
    expect(parts).toHaveLength(2)
    const names = await Promise.all(parts.map(async (part) => {
      const read = await readBackup(part)
      return read.ok ? read.entries.map(entry => entry.name) : []
    }))
    expect(names.flat()).toEqual(docs().map(doc => doc.name))
    expect(names.map(group => group.length)).toEqual([3, 1])
  })

  it('predicts file sizes exactly, so a limit equal to a file size keeps it whole', () => {
    const whole = size(serializeBackup(docs(), { provenance, now }))
    expect(serializeBackups(docs(), { provenance, now, maxBytes: whole })).toHaveLength(1)
    expect(serializeBackups(docs(), { provenance, now, maxBytes: whole - 1 })).toHaveLength(2)
  })

  it('keeps every file within the byte limit and puts an oversized document in a file of its own', () => {
    const one = size(serializeBackup([wallet()], { provenance, now }))
    const parts = serializeBackups(docs(), { provenance, now, maxBytes: one })
    for (const part of parts) {
      const count = (JSON.parse(part) as { documents: unknown[] }).documents.length
      expect(count === 1 || size(part) <= one).toBe(true)
    }
    expect(parts.length).toBeGreaterThan(1)
  })

  it('names parts only when there is more than one', () => {
    expect(backupFileName(now, { index: 0, count: 1 })).toBe('cascade-backup-2026-12-16.json')
    expect(backupFileName(now, { index: 1, count: 3 })).toBe('cascade-backup-2026-12-16-part-2-of-3.json')
  })
})
