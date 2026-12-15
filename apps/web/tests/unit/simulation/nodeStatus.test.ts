import { describe, expect, it } from 'vitest'
import { nodeRunStatus } from '~/simulation/nodeStatus'
import { NodeField, RunBuffer } from '~/simulation/runBuffer'
import { encodeNodeRows } from './encode'

function bufferWith(row: Partial<Record<number, number>>): RunBuffer {
  const buffer = new RunBuffer({ nodeCount: 1, edgeCount: 0, durationMicros: 1_000_000 })
  buffer.appendNodeRows(encodeNodeRows([
    { [NodeField.Second]: 0, [NodeField.Node]: -1 },
    { [NodeField.Second]: 0, [NodeField.Node]: 0, [NodeField.Flags]: 1, ...row },
  ]))
  return buffer
}

describe('nodeRunStatus', () => {
  it.each([
    [{ [NodeField.Flags]: 0 }, false, 'Down'],
    [{ [NodeField.Arrivals]: 10, [NodeField.Errors]: 3, [NodeField.Completions]: 7 }, false, 'Failing'],
    [{ [NodeField.Arrivals]: 10, [NodeField.Completions]: 10 }, true, 'Breaker open'],
    [{ [NodeField.Arrivals]: 10, [NodeField.Completions]: 10, [NodeField.Capacity]: 4, [NodeField.BusyAverageMilli]: 3800 }, false, 'Saturated'],
    [{ [NodeField.Arrivals]: 100, [NodeField.Errors]: 1, [NodeField.Completions]: 99 }, false, 'Degraded'],
    [{ [NodeField.Arrivals]: 10, [NodeField.Completions]: 10 }, false, 'Healthy'],
    [{}, false, 'Idle'],
  ])('derives %o (breaker open: %s) as %s', (row, breakerOpen, label) => {
    expect(nodeRunStatus(bufferWith(row), 0, 0, breakerOpen, false).label).toBe(label)
  })

  it('waits for seconds that have not arrived', () => {
    expect(nodeRunStatus(bufferWith({}), 1, 0, false, false).label).toBe('Waiting')
  })
})
