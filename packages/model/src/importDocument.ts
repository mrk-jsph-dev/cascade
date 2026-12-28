// Import pipeline for untrusted document text, ordered from cheapest to most expensive check:
// size, nesting depth, JSON syntax, format marker, migration, schema, referential integrity.
// The parsed value is only ever treated as data: nothing in it is executed or rendered as HTML.
import type { CascadeDocument } from './generated/types'
import { checkIntegrity, type IntegrityIssue } from './integrity'
import { DOCUMENT_FORMAT, MAX_IMPORT_BYTES, MAX_JSON_DEPTH } from './limits'
import { migrateDocument, UnsupportedVersionError } from './migrations'
import { validateDocumentSchema } from './schemaValidation'

export type ImportErrorCode
  = | 'too-large'
    | 'too-deep'
    | 'not-json'
    | 'not-cascade'
    /** Written by a newer version of Cascade: nothing is wrong with it. */
    | 'newer-version'
    | 'unsupported-version'
    | 'schema'
    | 'integrity'

export interface ImportError {
  code: ImportErrorCode
  message: string
  issues: IntegrityIssue[]
}

export type ImportResult
  = | { ok: true, document: CascadeDocument, migratedFrom: number | null }
    | { ok: false, error: ImportError }

const fail = (code: ImportErrorCode, message: string, issues: IntegrityIssue[] = []): ImportResult =>
  ({ ok: false, error: { code, message, issues } })

/** Byte length of `text` encoded as UTF-8, without allocating the encoded bytes. */
export function utf8Length(text: string): number {
  let bytes = 0
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    if (code < 0x80) bytes += 1
    else if (code < 0x800) bytes += 2
    else if (code >= 0xD800 && code <= 0xDBFF && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1)
      if (next >= 0xDC00 && next <= 0xDFFF) {
        bytes += 4
        i++
      }
      else {
        bytes += 3
      }
    }
    else bytes += 3
  }
  return bytes
}

/**
 * Maximum nesting depth of arrays and objects in JSON text, ignoring brackets inside strings.
 * Stops counting once `limit` is exceeded.
 */
export function jsonDepth(text: string, limit: number = Number.POSITIVE_INFINITY): number {
  let depth = 0
  let max = 0
  let inString = false
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    if (inString) {
      if (c === 0x5C) i++ // backslash: skip the escaped character
      else if (c === 0x22) inString = false
    }
    else if (c === 0x22) inString = true
    else if (c === 0x7B || c === 0x5B) {
      if (++depth > max) {
        max = depth
        if (max > limit) return max
      }
    }
    else if (c === 0x7D || c === 0x5D) depth--
  }
  return max
}

/** Parses and validates document text from an untrusted source. */
export async function importDocument(text: string): Promise<ImportResult> {
  if (utf8Length(text) > MAX_IMPORT_BYTES) {
    return fail('too-large', `The file is larger than ${MAX_IMPORT_BYTES / (1024 * 1024)} MB.`)
  }
  if (jsonDepth(text, MAX_JSON_DEPTH) > MAX_JSON_DEPTH) {
    return fail('too-deep', `The file nests data more than ${MAX_JSON_DEPTH} levels deep, which no Cascade document does.`)
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  }
  catch (error) {
    return fail('not-json', `The file is not valid JSON: ${error instanceof Error ? error.message : String(error)}`)
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)
    || (parsed as Record<string, unknown>).format !== DOCUMENT_FORMAT) {
    return fail('not-cascade', 'The file is not a Cascade architecture document.')
  }

  let migrated
  try {
    migrated = migrateDocument(parsed)
  }
  catch (error) {
    if (error instanceof UnsupportedVersionError) return fail(error.newer ? 'newer-version' : 'unsupported-version', error.message)
    throw error
  }

  const schema = await validateDocumentSchema(migrated.document)
  if (!schema.valid) {
    return fail('schema', `The document does not match the Cascade format. ${schema.issues[0]?.message ?? ''}`.trim(), schema.issues)
  }

  const issues = checkIntegrity(schema.document)
  if (issues.length > 0) {
    return fail('integrity', `The document has broken references. ${issues[0]!.message}`, issues)
  }

  return {
    ok: true,
    document: schema.document,
    migratedFrom: migrated.fromVersion === migrated.toVersion ? null : migrated.fromVersion,
  }
}
