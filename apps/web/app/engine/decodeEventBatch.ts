import { EVENT_RECORD_SIZE } from './protocol'

/** Column-oriented view of decoded event records. */
export interface EventColumns {
  count: number
  /** Virtual time in microseconds. Stored as float64: exact for values below 2^53 µs (≈ 285 years). */
  times: Float64Array
  kinds: Uint8Array
  /** Node index, or -1. */
  nodes: Int32Array
  /** Edge index, or -1. */
  edges: Int32Array
  /** Originating request, or -1. */
  correlations: Int32Array
  /** First kind-specific value (see eventCatalog). */
  values: Int32Array
  /** Second kind-specific value. */
  details: Int32Array
}

/**
 * Decodes row-major binary event records (layout: see EVENT_RECORD_SIZE) into typed-array
 * columns. Columns let charts and filters scan one field contiguously, and typed arrays keep the
 * data out of Vue's reactivity system and off the JS object heap.
 */
export function decodeEventBatch(buffer: ArrayBuffer): EventColumns {
  if (buffer.byteLength % EVENT_RECORD_SIZE !== 0) {
    throw new RangeError(`Batch length ${buffer.byteLength} is not a multiple of ${EVENT_RECORD_SIZE}.`)
  }
  const count = buffer.byteLength / EVENT_RECORD_SIZE
  const columns: EventColumns = {
    count,
    times: new Float64Array(count),
    kinds: new Uint8Array(count),
    nodes: new Int32Array(count),
    edges: new Int32Array(count),
    correlations: new Int32Array(count),
    values: new Int32Array(count),
    details: new Int32Array(count),
  }
  decodeInto(buffer, columns, 0)
  return columns
}

/** Decodes `buffer` into `columns` starting at row `offset`; the columns must have room. */
export function decodeInto(buffer: ArrayBuffer, columns: Omit<EventColumns, 'count'>, offset: number): number {
  const view = new DataView(buffer)
  const count = buffer.byteLength / EVENT_RECORD_SIZE
  for (let i = 0, at = 0; i < count; i++, at += EVENT_RECORD_SIZE) {
    const row = offset + i
    columns.times[row] = Number(view.getBigInt64(at, true))
    columns.kinds[row] = view.getUint8(at + 8)
    columns.nodes[row] = view.getInt32(at + 9, true)
    columns.edges[row] = view.getInt32(at + 13, true)
    columns.correlations[row] = view.getInt32(at + 17, true)
    columns.values[row] = view.getInt32(at + 21, true)
    columns.details[row] = view.getInt32(at + 25, true)
  }
  return count
}
