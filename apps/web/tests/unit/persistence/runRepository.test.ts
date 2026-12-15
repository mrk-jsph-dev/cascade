import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { SimulationSummary } from '~/engine/protocol'
import { openDatabase, type CascadeDatabase } from '~/persistence/db'
import { MAX_RUNS_PER_PROJECT, RunRepository } from '~/persistence/runRepository'

let db: CascadeDatabase
let repo: RunRepository
let counter = 0

beforeEach(async () => {
  db = openDatabase(`runs-${++counter}`)
  await db.open()
  repo = new RunRepository(db)
})

afterEach(async () => {
  db.close()
  await db.delete()
})

const summary = { fingerprint: 'abc', status: 'Completed' } as SimulationSummary

function run(id: string, minute: number, projectId = 'p') {
  return {
    id,
    projectId,
    createdAt: `2026-12-15T10:${String(minute).padStart(2, '0')}:00.000Z`,
    pinned: false,
    scenarioId: 's',
    scenarioName: 'Steady',
    seed: 42,
    engineVersion: '0.1.0',
    document: '{"name":"x"}',
    summary,
  }
}

describe('RunRepository', () => {
  it('stores a run with its metric chunks and loads it back', async () => {
    await repo.save(run('r1', 0), new Int32Array([1, 2, 3]).buffer, new Int32Array([4]).buffer)
    const stored = await repo.load('r1')
    expect(stored?.record.summary.fingerprint).toBe('abc')
    expect(stored?.record.sizeBytes).toBe(12 + 12 + 4)
    expect([...new Int32Array(stored!.nodeMetrics)]).toEqual([1, 2, 3])
    expect([...new Int32Array(stored!.edgeMetrics)]).toEqual([4])
  })

  it('keeps the newest unpinned runs per project and spares pinned ones', async () => {
    await repo.save(run('pinned', 0), new ArrayBuffer(0), new ArrayBuffer(0))
    await repo.setPinned('pinned', true)
    await repo.save(run('other-project', 0, 'q'), new ArrayBuffer(0), new ArrayBuffer(0))
    let pruned = 0
    for (let i = 1; i <= MAX_RUNS_PER_PROJECT + 2; i++) pruned += await repo.save(run(`r${i}`, i), new ArrayBuffer(4), new ArrayBuffer(4))
    expect(pruned).toBe(2)
    const ids = (await repo.list('p')).map(r => r.id)
    expect(ids).toHaveLength(MAX_RUNS_PER_PROJECT + 1)
    expect(ids[0]).toBe(`r${MAX_RUNS_PER_PROJECT + 2}`)
    expect(ids).toContain('pinned')
    expect(ids).not.toContain('r1')
    expect(await db.runChunks.where('runId').equals('r1').count()).toBe(0)
    expect(await repo.list('q')).toHaveLength(1)
  })

  it('deletes a run with its chunks', async () => {
    await repo.save(run('r1', 0), new ArrayBuffer(4), new ArrayBuffer(4))
    await repo.delete('r1')
    expect(await repo.load('r1')).toBeNull()
    expect(await db.runChunks.count()).toBe(0)
  })
})
