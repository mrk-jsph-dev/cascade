// Typed key-value settings stored in IndexedDB.
import type { ReminderSnooze } from './backupReminder'
import type { CascadeDatabase } from './db'

export interface Settings {
  /** Whether navigator.storage.persist() has been requested; it is asked for once. */
  persistenceRequested: boolean
  /** When the backup reminder was last postponed, if it was. */
  backupReminderSnooze: ReminderSnooze | null
}

export const DEFAULT_SETTINGS: Settings = { persistenceRequested: false, backupReminderSnooze: null }

export async function getSetting<K extends keyof Settings>(db: CascadeDatabase, key: K): Promise<Settings[K]> {
  const record = await db.settings.get(key)
  return record === undefined ? DEFAULT_SETTINGS[key] : record.value as Settings[K]
}

export async function setSetting<K extends keyof Settings>(db: CascadeDatabase, key: K, value: Settings[K]): Promise<void> {
  await db.settings.put({ key, value })
}
