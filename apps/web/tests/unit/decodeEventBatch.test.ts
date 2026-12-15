import { describe, expect, it } from 'vitest'
import { decodeEventBatch } from '~/engine/decodeEventBatch'
import { EVENT_RECORD_SIZE } from '~/engine/protocol'

/** Encodes records exactly as Cascade.Simulation.Kernel.EventLog.DrainBatch does. */
function encode(records: Array<[bigint, number, number, number, number, number, number]>): ArrayBuffer {
  const buffer = new ArrayBuffer(records.length * EVENT_RECORD_SIZE)
  const view = new DataView(buffer)
  records.forEach(([time, kind, node, edge, correlation, value, detail], i) => {
    const offset = i * EVENT_RECORD_SIZE
    view.setBigInt64(offset, time, true)
    view.setUint8(offset + 8, kind)
    view.setInt32(offset + 9, node, true)
    view.setInt32(offset + 13, edge, true)
    view.setInt32(offset + 17, correlation, true)
    view.setInt32(offset + 21, value, true)
    view.setInt32(offset + 25, detail, true)
  })
  return buffer
}

describe('decodeEventBatch', () => {
  it('decodes every field of every record', () => {
    const columns = decodeEventBatch(encode([
      [246_587_791n, 7, 2, 5, 123_456, 3, 9],
      [0n, 1, 0, -1, -1, -2_147_483_648, 2_147_483_647],
    ]))

    expect(columns.count).toBe(2)
    expect([...columns.times]).toEqual([246_587_791, 0])
    expect([...columns.kinds]).toEqual([7, 1])
    expect([...columns.nodes]).toEqual([2, 0])
    expect([...columns.edges]).toEqual([5, -1])
    expect([...columns.correlations]).toEqual([123_456, -1])
    expect([...columns.values]).toEqual([3, -2_147_483_648])
    expect([...columns.details]).toEqual([9, 2_147_483_647])
  })

  it('keeps microsecond times exact up to 2^53', () => {
    const columns = decodeEventBatch(encode([[2n ** 53n - 1n, 1, 0, 0, 0, 0, 0]]))
    expect(columns.times[0]).toBe(Number.MAX_SAFE_INTEGER)
  })

  it('accepts an empty batch', () => {
    expect(decodeEventBatch(new ArrayBuffer(0)).count).toBe(0)
  })

  it('rejects a truncated batch', () => {
    expect(() => decodeEventBatch(new ArrayBuffer(EVENT_RECORD_SIZE + 1))).toThrow(RangeError)
  })
})
