// A synchronous copy of unsaved edits for the moment a page goes away.
//
// Saving a project takes several IndexedDB steps, and a page that is reloaded or closed does not
// run long enough to finish them. localStorage writes finish before the call returns, so the unsaved
// document is copied there while the page is leaving. The next visit reads the copy, and the copy is
// removed once its document is in the database. localStorage holds about 5 million characters per
// site, so a very large project may not fit; the caller then has to ask before leaving.
import { importDocument, serializeDocument, type CascadeDocument } from '@cascade/model'

const PREFIX = 'cascade:recovery:'

interface StoredCopy {
  text: string
  /** `updatedAt` of the stored documents the copy may replace: the last one read and any being written. */
  bases: string[]
}

export type RecoveryResult
  /** No usable copy, or its content is already stored. */
  = | { action: 'none' }
    /** The copy continues from the stored project (or the project was never stored). */
    | { action: 'apply', document: CascadeDocument }
    /** The project was saved elsewhere after the copy was made, so the copy must not replace it. */
    | { action: 'keep', document: CascadeDocument }
    /** Written by a newer version of the app. It must stay as it is, for a later visit to read. */
    | { action: 'newer' }

function storage(): Storage | undefined {
  try {
    // Reading the property throws when the browser blocks site data.
    return globalThis.localStorage
  }
  catch {
    return undefined
  }
}

/** Writes the copy; false when the browser refused it. */
export function writeRecoveryCopy(document: CascadeDocument, bases: readonly string[]): boolean {
  const target = storage()
  if (!target) return false
  try {
    target.setItem(PREFIX + document.id, JSON.stringify({ text: serializeDocument(document), bases: [...bases] } satisfies StoredCopy))
    return true
  }
  catch {
    return false
  }
}

export function clearRecoveryCopy(projectId: string): void {
  storage()?.removeItem(PREFIX + projectId)
}

/** Removes the copies of every project. */
export function clearAllRecoveryCopies(): void {
  const target = storage()
  if (!target) return
  for (const key of Object.keys(target)) {
    if (key.startsWith(PREFIX)) target.removeItem(key)
  }
}

function parse(raw: string): StoredCopy | null {
  try {
    const value = JSON.parse(raw) as Partial<StoredCopy> | null
    return typeof value?.text === 'string' && Array.isArray(value.bases) ? { text: value.text, bases: value.bases } : null
  }
  catch {
    return null
  }
}

/**
 * Decides what to do with a project's copy, given its stored document (null when it was never
 * stored). A copy that cannot be used, or adds nothing, is removed. Any other copy stays until the
 * caller has stored its document. Only call this while holding the project's edit lock: otherwise
 * the copy belongs to the tab that is editing.
 */
export async function readRecoveryCopy(projectId: string, stored: CascadeDocument | null): Promise<RecoveryResult> {
  const raw = storage()?.getItem(PREFIX + projectId)
  if (!raw) return { action: 'none' }
  const copy = parse(raw)
  const result = copy ? await importDocument(copy.text) : null
  if (result && !result.ok && result.error.code === 'unsupported-version') return { action: 'newer' }
  if (!copy || !result?.ok || result.document.id !== projectId) {
    clearRecoveryCopy(projectId)
    return { action: 'none' }
  }
  const { document } = result
  if (!stored) return { action: 'apply', document }
  if (serializeDocument({ ...document, updatedAt: stored.updatedAt }) === serializeDocument(stored)) {
    clearRecoveryCopy(projectId)
    return { action: 'none' }
  }
  return { action: copy.bases.includes(stored.updatedAt) ? 'apply' : 'keep', document }
}
