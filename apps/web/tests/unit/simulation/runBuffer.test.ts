import { describe, expect, it } from 'vitest'
import { EVENT_RECORD_SIZE } from '~/engine/protocol'
import { EventKind } from '~/simulation/eventCatalog'
import { EdgeField, NodeField, RunBuffer } from '~/simulation/runBuffer'
import { encodeEdgeRows, encodeEvents, encodeNodeRows } from './encode'

const shape = { nodeCount: 2, edgeCount: 1, durationMicros: 2_500_000 }

describe('RunBuffer', () => {
  it('sizes dense metrics for every second of the scenario, rounding up', () => {
    const buffer = new RunBuffer(shape)
    expect(buffer.seconds).toBe(3)
    expect(buffer.nodeSlots).toBe(3)
  })

  it('appends events across batches and grows its columns', () => {
    const buffer = new RunBuffer(shape)
    const batch = Array.from({ length: 20_000 }, (_, i) => [i * 10, EventKind.CallStarted, i % 2, 0, i, 1, 0] as [number, number, number, number, number, number, number])
    buffer.appendEvents(encodeEvents(batch.slice(0, 15_000)))
    buffer.appendEvents(encodeEvents(batch.slice(15_000)))
    expect(buffer.eventCount).toBe(20_000)
    expect(buffer.times[19_999]).toBe(199_990)
    expect(buffer.correlations[19_999]).toBe(19_999)
    expect(buffer.nodes[3]).toBe(1)
  })

  it('stops storing events at its byte cap but keeps counting them', () => {
    const buffer = new RunBuffer(shape, 100 * EVENT_RECORD_SIZE)
    buffer.appendEvents(encodeEvents(Array.from({ length: 80 }, (_, i) => [i, 1, 0])))
    buffer.appendEvents(encodeEvents(Array.from({ length: 40 }, (_, i) => [80 + i, 1, 0])))
    buffer.appendEvents(encodeEvents([[500, 1, 0]]))
    expect(buffer.eventCount).toBe(80)
    expect(buffer.eventsDropped).toBe(41)
    expect(buffer.eventsTruncated).toBe(true)
  })

  it('finds events by time with upperBound', () => {
    const buffer = new RunBuffer(shape)
    buffer.appendEvents(encodeEvents([[0, 1, 0], [10, 1, 0], [10, 1, 0], [20, 1, 0]]))
    expect(buffer.upperBound(-1)).toBe(0)
    expect(buffer.upperBound(10)).toBe(3)
    expect(buffer.upperBound(25)).toBe(4)
  })

  it('places node rows by second and node, counting complete seconds', () => {
    const buffer = new RunBuffer(shape)
    buffer.appendNodeRows(encodeNodeRows([
      { [NodeField.Second]: 0, [NodeField.Node]: -1, [NodeField.Completions]: 7 },
      { [NodeField.Second]: 0, [NodeField.Node]: 0, [NodeField.Arrivals]: 3 },
      { [NodeField.Second]: 0, [NodeField.Node]: 1, [NodeField.Arrivals]: 4 },
      { [NodeField.Second]: 1, [NodeField.Node]: -1, [NodeField.Completions]: 9 },
    ]))
    expect(buffer.secondsReceived).toBe(1)
    expect(buffer.node(0, -1, NodeField.Completions)).toBe(7)
    expect(buffer.node(0, 1, NodeField.Arrivals)).toBe(4)
    expect(buffer.series(-1, NodeField.Completions, 2)).toEqual([7, 9])
  })

  it('stores sparse edge rows and reads missing ones as zero', () => {
    const buffer = new RunBuffer(shape)
    buffer.appendEdgeRows(encodeEdgeRows([[1, 0, 12, 3, 2, 1]]))
    expect(buffer.edge(1, 0, EdgeField.Count)).toBe(12)
    expect(buffer.edge(1, 0, EdgeField.Errors)).toBe(3)
    expect(buffer.edge(1, 0, EdgeField.Breaker)).toBe(2)
    expect(buffer.edge(0, 0, EdgeField.Count)).toBe(0)
  })

  it('round-trips metrics through a snapshot', () => {
    const buffer = new RunBuffer(shape)
    buffer.appendNodeRows(encodeNodeRows([{ [NodeField.Second]: 2, [NodeField.Node]: 1, [NodeField.Errors]: 5 }]))
    const { nodeMetrics, edgeMetrics } = buffer.metricsSnapshot()
    const restored = new RunBuffer(shape)
    restored.loadMetrics(nodeMetrics, edgeMetrics, 3)
    expect(restored.node(2, 1, NodeField.Errors)).toBe(5)
    expect(restored.secondsReceived).toBe(3)
    expect(restored.availableMicros).toBe(2_500_000)
  })
})
