import { describe, expect, it } from 'vitest'
import { EventKind } from '~/simulation/eventCatalog'
import { EventFilterIndex } from '~/simulation/eventFilter'
import { RunBuffer } from '~/simulation/runBuffer'
import { encodeEvents } from './encode'

const buffer = () => new RunBuffer({ nodeCount: 2, edgeCount: 0, durationMicros: 1_000_000 })

describe('EventFilterIndex', () => {
  it('indexes matching events incrementally as they arrive', () => {
    const b = buffer()
    const index = new EventFilterIndex()
    b.appendEvents(encodeEvents([[0, EventKind.CallStarted, 0], [5, EventKind.CallFailed, 1]]))
    index.update(b, { group: 'failures', node: -1 })
    expect(index.count).toBe(1)
    b.appendEvents(encodeEvents([[9, EventKind.RequestFailed, 0], [9, EventKind.Acked, 1]]))
    index.update(b, { group: 'failures', node: -1 })
    expect(index.count).toBe(2)
    expect(index.at(1)).toBe(2)
  })

  it('rescans when the filter changes', () => {
    const b = buffer()
    b.appendEvents(encodeEvents([[0, EventKind.Published, 0], [1, EventKind.Acked, 1], [2, EventKind.RetryScheduled, 1]]))
    const index = new EventFilterIndex()
    index.update(b, { group: 'messages', node: -1 })
    expect(index.count).toBe(2)
    index.update(b, { group: 'all', node: 1 })
    expect(index.count).toBe(2)
    expect([index.at(0), index.at(1)]).toEqual([1, 2])
  })

  it('counts matches up to a virtual time', () => {
    const b = buffer()
    b.appendEvents(encodeEvents([[0, 1, 0], [10, 1, 0], [20, 1, 0]]))
    const index = new EventFilterIndex()
    index.update(b, { group: 'all', node: -1 })
    expect(index.countUpTo(10)).toBe(2)
    expect(index.countUpTo(-1)).toBe(0)
  })
})
