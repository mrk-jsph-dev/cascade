// Formatting of virtual times and simulated measurements. Every value shown in the Lab is virtual
// (simulated) time, never wall-clock time.

/** mm:ss.mmm of a virtual time in microseconds; hours are folded into minutes. */
export function formatClock(micros: number): string {
  const totalMs = Math.max(0, Math.floor(micros / 1000))
  const minutes = Math.floor(totalMs / 60_000)
  const seconds = Math.floor((totalMs % 60_000) / 1000)
  const ms = totalMs % 1000
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(ms).padStart(3, '0')}`
}

/** mm:ss of a whole number of seconds, for chart axes. */
export function formatSeconds(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

/** A latency in microseconds as "850 µs", "12.4 ms" or "1.25 s". */
export function formatLatency(micros: number): string {
  if (micros < 1000) return `${Math.round(micros)} µs`
  if (micros < 10_000) return `${(micros / 1000).toFixed(1)} ms`
  if (micros < 1_000_000) return `${Math.round(micros / 1000)} ms`
  return `${(micros / 1_000_000).toFixed(2)} s`
}

/** A count per second with one decimal below 100. */
export function formatRate(perSecond: number): string {
  return perSecond < 100 ? perSecond.toFixed(1) : String(Math.round(perSecond))
}

export function formatCount(value: number): string {
  return new Intl.NumberFormat('en-US').format(value)
}
