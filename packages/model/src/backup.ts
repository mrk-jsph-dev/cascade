// Backup files: every project's current document in one JSON file.
//
// A backup is an envelope around complete documents. Reading one never trusts the envelope's
// contents: each entry is re-serialized and passed through importDocument, so it meets exactly the
// size, depth, migration, schema and integrity checks of a single-document import. One bad entry
// is reported on its own and does not reject the others.
import type { CascadeDocument } from './generated/types'
import { timestamp, type Provenance } from './documents'
import { importDocument, jsonDepth, utf8Length, type ImportResult } from './importDocument'
import { MAX_JSON_DEPTH } from './limits'

/** Value of the `format` field that identifies a Cascade backup. */
export const BACKUP_FORMAT = 'cascade.backup'

/** Current backup envelope version. */
export const BACKUP_FORMAT_VERSION = 1

/** Largest accepted backup file, in bytes of UTF-8 text. */
export const MAX_BACKUP_BYTES = 64 * 1024 * 1024

/** Most documents one backup may hold. */
export const MAX_BACKUP_DOCUMENTS = 500

/** The envelope nests each document two levels deeper: root object, then the documents array. */
const BACKUP_DEPTH_OVERHEAD = 2

/** Longest entry name kept for messages; names are user text and are only ever shown as text. */
const MAX_ENTRY_NAME = 80

export interface BackupEnvelope {
  format: typeof BACKUP_FORMAT
  formatVersion: number
  createdAt: string
  createdWith: Provenance
  documents: CascadeDocument[]
}

export type BackupErrorCode
  = | 'too-large'
    | 'too-deep'
    | 'not-json'
    | 'not-backup'
    | 'unsupported-version'
    | 'invalid-backup'
    | 'too-many'

export interface BackupError {
  code: BackupErrorCode
  message: string
}

export interface BackupEntry {
  /** Zero-based position in the backup's documents array. */
  index: number
  /** The entry's `name` when it has a string one, for messages about entries that fail. */
  name: string | null
  result: ImportResult
}

export type BackupReadResult
  = | { ok: true, createdAt: string | null, entries: BackupEntry[] }
    | { ok: false, error: BackupError }

export interface BackupOptions {
  provenance: Provenance
  /** Defaults to the current time; injectable for tests. */
  now?: Date
}

/** Serializes documents as a backup file, formatted like an exported document. */
export function serializeBackup(documents: readonly CascadeDocument[], options: BackupOptions): string {
  const envelope: BackupEnvelope = {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    createdAt: timestamp(options.now ?? new Date()),
    createdWith: { app: options.provenance.app, engine: options.provenance.engine },
    documents: [...documents],
  }
  return `${JSON.stringify(envelope, null, 2)}\n`
}

/**
 * File name for a backup made at `now` (UTC date), e.g. `cascade-backup-2026-12-16.json`; with
 * `part`, one file of a backup split across several (`…-2026-12-16-part-2-of-3.json`).
 */
export function backupFileName(now: Date = new Date(), part?: { index: number, count: number }): string {
  const date = timestamp(now).slice(0, 10)
  return part && part.count > 1
    ? `cascade-backup-${date}-part-${part.index + 1}-of-${part.count}.json`
    : `cascade-backup-${date}.json`
}

export interface SplitBackupOptions extends BackupOptions {
  /** Defaults to MAX_BACKUP_BYTES; smaller values are for tests. */
  maxBytes?: number
  /** Defaults to MAX_BACKUP_DOCUMENTS; smaller values are for tests. */
  maxDocuments?: number
}

/**
 * Serializes documents as one or more backup files, each within the limits readBackup accepts,
 * keeping document order. Every document that passes importDocument fits in a file of its own
 * (MAX_IMPORT_BYTES is far below MAX_BACKUP_BYTES), so splitting always succeeds.
 *
 * A document's share of the file is measured exactly: JSON.stringify with two-space indentation
 * indents each line of an element of the top-level `documents` array by four more spaces than the
 * document serialized on its own, and separates elements with ",\n". The result is exact, so the
 * sum predicts each file's size.
 */
export function serializeBackups(documents: readonly CascadeDocument[], options: SplitBackupOptions): string[] {
  const maxBytes = options.maxBytes ?? MAX_BACKUP_BYTES
  const maxDocuments = options.maxDocuments ?? MAX_BACKUP_DOCUMENTS
  const now = options.now ?? new Date()
  // A non-empty array serializes as "[\n" … "\n  ]" instead of "[]": two bytes more than the
  // per-element separators counted below account for.
  const envelopeBytes = utf8Length(serializeBackup([], { ...options, now })) + 2
  const groups: CascadeDocument[][] = []
  let group: CascadeDocument[] = []
  let groupBytes = envelopeBytes
  for (const document of documents) {
    const own = JSON.stringify(document, null, 2)
    const lines = own.split('\n').length
    const bytes = utf8Length(own) + 4 * lines + 2
    if (group.length > 0 && (group.length >= maxDocuments || groupBytes + bytes > maxBytes)) {
      groups.push(group)
      group = []
      groupBytes = envelopeBytes
    }
    group.push(document)
    groupBytes += bytes
  }
  if (group.length > 0 || groups.length === 0) groups.push(group)
  return groups.map((part) => {
    const text = serializeBackup(part, { ...options, now })
    // The size accounting above is exact; this guards it, since an oversized file would be
    // refused on restore.
    if (part.length > 1 && utf8Length(text) > maxBytes) throw new Error('Backup part exceeds the size limit.')
    return text
  })
}

const fail = (code: BackupErrorCode, message: string): BackupReadResult => ({ ok: false, error: { code, message } })

function entryName(entry: unknown): string | null {
  if (typeof entry !== 'object' || entry === null) return null
  const name = (entry as Record<string, unknown>).name
  return typeof name === 'string' ? name.slice(0, MAX_ENTRY_NAME) : null
}

/**
 * Parses backup text from an untrusted source and validates each document in it. Returns
 * `not-backup` when the text is JSON but not a backup (for example a single document), so a
 * caller accepting both kinds can fall back to importDocument.
 */
export async function readBackup(text: string): Promise<BackupReadResult> {
  if (utf8Length(text) > MAX_BACKUP_BYTES) {
    return fail('too-large', `The file is larger than ${MAX_BACKUP_BYTES / (1024 * 1024)} MB.`)
  }
  const depthLimit = MAX_JSON_DEPTH + BACKUP_DEPTH_OVERHEAD
  if (jsonDepth(text, depthLimit) > depthLimit) {
    return fail('too-deep', `The file nests data more than ${depthLimit} levels deep, which no Cascade file does.`)
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  }
  catch (error) {
    return fail('not-json', `The file is not valid JSON: ${error instanceof Error ? error.message : String(error)}`)
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)
    || (parsed as Record<string, unknown>).format !== BACKUP_FORMAT) {
    return fail('not-backup', 'The file is not a Cascade backup.')
  }
  const envelope = parsed as Record<string, unknown>

  const version = envelope.formatVersion
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return fail('invalid-backup', 'The backup has no valid format version.')
  }
  if (version > BACKUP_FORMAT_VERSION) {
    return fail('unsupported-version', `The backup was made by a newer version of Cascade (backup format ${version}). Update Cascade to restore it.`)
  }

  const documents = envelope.documents
  if (!Array.isArray(documents)) return fail('invalid-backup', 'The backup has no list of documents.')
  if (documents.length > MAX_BACKUP_DOCUMENTS) {
    return fail('too-many', `The backup holds ${documents.length} projects; at most ${MAX_BACKUP_DOCUMENTS} can be restored at once.`)
  }

  const entries: BackupEntry[] = []
  for (const [index, entry] of documents.entries()) {
    entries.push({ index, name: entryName(entry), result: await importDocument(JSON.stringify(entry)) })
  }
  return { ok: true, createdAt: typeof envelope.createdAt === 'string' ? envelope.createdAt : null, entries }
}
