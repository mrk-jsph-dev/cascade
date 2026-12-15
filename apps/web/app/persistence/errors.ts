// Classification of IndexedDB failures that callers handle differently from bugs.

/**
 * True when a write failed because the origin's storage quota is exhausted. Dexie wraps the
 * DOMException from IndexedDB; depending on the browser the name appears on the error itself or
 * on its `inner` error.
 */
export function isQuotaError(error: unknown): boolean {
  for (let current: unknown = error; current; current = (current as { inner?: unknown }).inner) {
    const name = (current as { name?: unknown }).name
    if (name === 'QuotaExceededError' || name === 'QuotaExceeded') return true
  }
  return false
}

/** IndexedDB is unavailable, e.g. in some private browsing modes or when disabled by policy. */
export function isStorageUnavailable(error: unknown): boolean {
  const name = (error as { name?: unknown } | null)?.name
  return name === 'MissingAPIError' || name === 'InvalidStateError' || name === 'OpenFailedError'
}
