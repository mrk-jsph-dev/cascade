/**
 * Whether an error thrown by an engine export leaves the .NET runtime unusable.
 *
 * A .NET exception reaches JavaScript as an ordinary error and the runtime keeps working, so the
 * request simply fails. A WebAssembly trap (WebAssembly.RuntimeError, for example an out-of-bounds
 * memory access or `unreachable`) leaves the runtime in an unknown state, and a runtime that has
 * exited fails every later call. A trap is recognized by its type; any other error counts
 * as fatal when the runtime no longer answers `probe` (a cheap export such as Version()).
 */
export function isFatalEngineError(error: unknown, probe: () => unknown): boolean {
  if (typeof WebAssembly !== 'undefined' && error instanceof WebAssembly.RuntimeError) return true
  try {
    probe()
    return false
  }
  catch {
    return true
  }
}
