import { EDGE_ROW_FIELDS, EVENT_RECORD_SIZE, NODE_ROW_FIELDS } from '~/engine/protocol'

/** Encodes event records exactly as Cascade.Simulation.Kernel.EventLog.DrainBatch does. */
export function encodeEvents(records: Array<[time: number, kind: number, node: number, edge?: number, correlation?: number, value?: number, detail?: number]>): ArrayBuffer {
  const buffer = new ArrayBuffer(records.length * EVENT_RECORD_SIZE)
  const view = new DataView(buffer)
  records.forEach(([time, kind, node, edge = -1, correlation = -1, value = 0, detail = 0], i) => {
    const at = i * EVENT_RECORD_SIZE
    view.setBigInt64(at, BigInt(time), true)
    view.setUint8(at + 8, kind)
    view.setInt32(at + 9, node, true)
    view.setInt32(at + 13, edge, true)
    view.setInt32(at + 17, correlation, true)
    view.setInt32(at + 21, value, true)
    view.setInt32(at + 25, detail, true)
  })
  return buffer
}

/** Node rows as the engine writes them; unspecified fields are zero. */
export function encodeNodeRows(rows: Array<Partial<Record<number, number>>>): ArrayBuffer {
  const values = new Int32Array(rows.length * NODE_ROW_FIELDS)
  rows.forEach((row, r) => {
    for (const [field, value] of Object.entries(row)) values[r * NODE_ROW_FIELDS + Number(field)] = value!
  })
  return values.buffer
}

export function encodeEdgeRows(rows: number[][]): ArrayBuffer {
  return new Int32Array(rows.flatMap(row => row.slice(0, EDGE_ROW_FIELDS))).buffer
}
