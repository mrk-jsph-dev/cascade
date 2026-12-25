// Removing everything Cascade keeps in this browser, and detecting when that is unsafe.
//
// Cascade stores projects, revisions, runs and settings in IndexedDB, and per-device display
// preferences and copies of unsaved edits in localStorage: keys under `cascade:` written by Cascade itself, and panel sizes,
// which reka-ui's SplitterGroup saves under `reka:<autoSaveId>` (reka-ui 2.x, utils/storage.js);
// every autoSaveId Cascade uses starts with `cascade:`.
import type { CascadeDatabase } from './db'
import { projectLockName } from './locks'

/** localStorage key prefixes owned by Cascade. */
export const LOCAL_STORAGE_PREFIXES = ['cascade:', 'reka:cascade:'] as const

/** Subset of the Storage interface used here; injectable for tests. */
export interface KeyValueStorage {
  readonly length: number
  key: (index: number) => string | null
  removeItem: (key: string) => void
}

/** Removes Cascade's localStorage keys and returns how many were removed. */
export function clearLocalPreferences(storage: KeyValueStorage): number {
  const keys: string[] = []
  // Collected first: removing while iterating shifts the indexes of the remaining keys.
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index)
    if (key !== null && LOCAL_STORAGE_PREFIXES.some(prefix => key.startsWith(prefix))) keys.push(key)
  }
  for (const key of keys) storage.removeItem(key)
  return keys.length
}

/**
 * Empties every table of the database in one transaction (projects, documents, revisions, runs,
 * run data and settings), then removes Cascade's localStorage preferences. The database itself is
 * kept, so open connections in this tab stay usable.
 */
export async function clearLocalData(db: CascadeDatabase, storage: KeyValueStorage | undefined): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map(table => table.clear()))
  })
  if (storage) clearLocalPreferences(storage)
}

/** Subset of LockManager used here; injectable for tests. */
export interface LockQueryLike {
  query: () => Promise<{ held?: Array<{ name?: string }> }>
}

/**
 * Number of projects open for editing in any tab of this site, from the project edit locks
 * (navigator.locks.query() reports locks held by every tab of the origin). Null when the Web Locks
 * API is unavailable, so other tabs cannot be detected.
 */
export async function countOpenProjects(manager: LockQueryLike | null = locksApi()): Promise<number | null> {
  if (!manager) return null
  const prefix = projectLockName('')
  const { held = [] } = await manager.query()
  return held.filter(lock => lock.name?.startsWith(prefix)).length
}

function locksApi(): LockQueryLike | null {
  return typeof navigator === 'undefined' ? null : ((navigator.locks as LockQueryLike | undefined) ?? null)
}
