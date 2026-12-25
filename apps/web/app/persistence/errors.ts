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

const UNAVAILABLE = new Set(['MissingAPIError', 'InvalidStateError', 'OpenFailedError', 'SecurityError'])

/**
 * True when opening IndexedDB failed because the browser does not offer it or refuses it, e.g. in
 * some private browsing modes or when site data is blocked. Dexie reports a failed open as a
 * DatabaseClosedError with the cause as its `inner` error. A DatabaseClosedError without such a
 * cause means that the connection was closed later, which is not this case.
 */
export function isStorageUnavailable(error: unknown): boolean {
  for (let current: unknown = error; current; current = (current as { inner?: unknown }).inner) {
    if (UNAVAILABLE.has(String((current as { name?: unknown }).name))) return true
  }
  return false
}
