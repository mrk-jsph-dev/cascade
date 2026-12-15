// Indices of the stored events that match a filter, maintained incrementally: when new events
// arrive only they are scanned, so filtering stays cheap while a run streams millions of events.
import { kindInfo } from './eventCatalog'
import type { RunBuffer } from './runBuffer'

export interface EventFilter {
  /** 'all', 'failures', or an event group. */
  group: string
  /** Node index, or −1 for every component. */
  node: number
}

export class EventFilterIndex {
  private matches = new Int32Array(1024)
  private scanned = 0
  private buffer: RunBuffer | null = null
  private key = ''
  /** Number of matching events found so far. */
  count = 0

  /** Brings the index up to date with `buffer` under `filter`, rescanning if either changed. */
  update(buffer: RunBuffer | null, filter: EventFilter): void {
    const key = `${filter.group}:${filter.node}`
    if (buffer !== this.buffer || key !== this.key) {
      this.buffer = buffer
      this.key = key
      this.count = 0
      this.scanned = 0
    }
    if (!buffer) return
    for (; this.scanned < buffer.eventCount; this.scanned++) {
      if (!matches(buffer, this.scanned, filter)) continue
      if (this.count === this.matches.length) {
        const grown = new Int32Array(this.matches.length * 2)
        grown.set(this.matches)
        this.matches = grown
      }
      this.matches[this.count++] = this.scanned
    }
  }

  /** Event index of the `i`-th match. */
  at(i: number): number {
    return this.matches[i]!
  }

  /** Number of matches at or before `micros`. */
  countUpTo(micros: number): number {
    const buffer = this.buffer
    if (!buffer) return 0
    let low = 0
    let high = this.count
    while (low < high) {
      const mid = (low + high) >>> 1
      if (buffer.times[this.matches[mid]!]! <= micros) low = mid + 1
      else high = mid
    }
    return low
  }
}

function matches(buffer: RunBuffer, index: number, filter: EventFilter): boolean {
  if (filter.node >= 0 && buffer.nodes[index] !== filter.node) return false
  if (filter.group === 'all') return true
  const info = kindInfo(buffer.kinds[index]!)
  return filter.group === 'failures' ? info.category === 'failure' : info.group === filter.group
}
