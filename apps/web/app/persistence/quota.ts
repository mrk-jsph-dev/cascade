// Storage quota reporting and persistence requests (StorageManager API).
//
// Browsers may evict an origin's IndexedDB data under storage pressure (Safari also after seven
// days without a visit) unless the origin holds persistent storage. persist() is requested once,
// when the first project is created; the browser may grant it silently, ask the user, or refuse.

export const QUOTA_WARNING_RATIO = 0.7
export const QUOTA_CRITICAL_RATIO = 0.9

export type QuotaLevel = 'ok' | 'warning' | 'critical'

export interface StorageEstimateSummary {
  usageBytes: number
  quotaBytes: number
  ratio: number
  level: QuotaLevel
  persisted: boolean | null
}

/** Subset of StorageManager used here; injectable for tests. */
export interface StorageManagerLike {
  estimate?: () => Promise<StorageEstimate>
  persist?: () => Promise<boolean>
  persisted?: () => Promise<boolean>
}

function storageManager(): StorageManagerLike | undefined {
  return typeof navigator === 'undefined' ? undefined : navigator.storage
}

export function quotaLevel(ratio: number): QuotaLevel {
  if (ratio >= QUOTA_CRITICAL_RATIO) return 'critical'
  if (ratio >= QUOTA_WARNING_RATIO) return 'warning'
  return 'ok'
}

/** Current usage against quota, or null when the browser does not report it. */
export async function estimateStorage(manager: StorageManagerLike | undefined = storageManager()): Promise<StorageEstimateSummary | null> {
  if (!manager?.estimate) return null
  const { usage, quota } = await manager.estimate()
  if (usage === undefined || quota === undefined || quota <= 0) return null
  const ratio = usage / quota
  const persisted = manager.persisted ? await manager.persisted() : null
  return { usageBytes: usage, quotaBytes: quota, ratio, level: quotaLevel(ratio), persisted }
}

/** Requests persistent storage; resolves to whether it is granted (false when unsupported). */
export async function requestPersistence(manager: StorageManagerLike | undefined = storageManager()): Promise<boolean> {
  if (!manager?.persist) return false
  if (manager.persisted && await manager.persisted()) return true
  return manager.persist()
}

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB']

/** Formats a byte count with binary units: 1536 → "1.5 KB". */
export function formatBytes(bytes: number): string {
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024
    unit++
  }
  const digits = unit === 0 || value >= 100 ? 0 : 1
  return `${value.toFixed(digits)} ${UNITS[unit]}`
}
