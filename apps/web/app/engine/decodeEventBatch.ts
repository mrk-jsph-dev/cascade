import { EVENT_RECORD_SIZE } from './protocol'

/** Column-oriented view of one decoded event batch. */
export interface EventColumns {
  count: number
  /** Virtual time in microseconds. Stored as float64: exact for values below 2^53 µs (≈ 285 years). */
  times: Float64Array
  kinds: Uint8Array
  nodes: Int32Array
  correlations: Int32Array
  attributes: Int32Array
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
  const view = new DataView(buffer)
  const columns: EventColumns = {
    count,
    times: new Float64Array(count),
    kinds: new Uint8Array(count),
    nodes: new Int32Array(count),
    correlations: new Int32Array(count),
    attributes: new Int32Array(count),
  }
  for (let i = 0, offset = 0; i < count; i++, offset += EVENT_RECORD_SIZE) {
    columns.times[i] = Number(view.getBigInt64(offset, true))
    columns.kinds[i] = view.getUint8(offset + 8)
    columns.nodes[i] = view.getInt32(offset + 9, true)
    columns.correlations[i] = view.getInt32(offset + 13, true)
    columns.attributes[i] = view.getInt32(offset + 17, true)
  }
  return columns
}
