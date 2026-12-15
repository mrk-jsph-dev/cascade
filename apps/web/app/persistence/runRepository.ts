// Saved simulation runs of a project: the run record (summary and the exact document simulated)
// plus its per-second metric arrays as chunks. Runs are pruned to the newest MAX_RUNS_PER_PROJECT
// unpinned ones whenever one is saved.
import { utf8Length } from '@cascade/model'
import type { CascadeDatabase, RunRecord } from './db'

export const MAX_RUNS_PER_PROJECT = 20

export const NODE_METRICS_CHUNK = 'nodeMetrics'
export const EDGE_METRICS_CHUNK = 'edgeMetrics'

export interface StoredRun {
  record: RunRecord
  nodeMetrics: ArrayBuffer
  edgeMetrics: ArrayBuffer
}

export class RunRepository {
  constructor(private readonly db: CascadeDatabase) {}

  /** Stores a run and prunes the project's oldest unpinned runs; returns how many were pruned. */
  async save(run: Omit<RunRecord, 'sizeBytes'>, nodeMetrics: ArrayBuffer, edgeMetrics: ArrayBuffer): Promise<number> {
    const record: RunRecord = { ...run, sizeBytes: utf8Length(run.document) + nodeMetrics.byteLength + edgeMetrics.byteLength }
    const { runs, runChunks } = this.db
    return this.db.transaction('rw', [runs, runChunks], async () => {
      await runs.put(record)
      await runChunks.bulkPut([
        { runId: run.id, projectId: run.projectId, kind: NODE_METRICS_CHUNK, seq: 0, data: nodeMetrics },
        { runId: run.id, projectId: run.projectId, kind: EDGE_METRICS_CHUNK, seq: 0, data: edgeMetrics },
      ])
      const all = await runs.where('projectId').equals(run.projectId).toArray()
      const expired = all
        .filter(r => !r.pinned)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(MAX_RUNS_PER_PROJECT)
        .map(r => r.id)
      if (expired.length > 0) {
        await runs.bulkDelete(expired)
        await runChunks.where('runId').anyOf(expired).delete()
      }
      return expired.length
    })
  }

  /** The project's runs, newest first. */
  async list(projectId: string): Promise<RunRecord[]> {
    const all = await this.db.runs.where('projectId').equals(projectId).toArray()
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  async load(runId: string): Promise<StoredRun | null> {
    const record = await this.db.runs.get(runId)
    if (!record) return null
    const chunks = await this.db.runChunks.where('runId').equals(runId).toArray()
    const chunk = (kind: string) => chunks.find(c => c.kind === kind)?.data ?? new ArrayBuffer(0)
    return { record, nodeMetrics: chunk(NODE_METRICS_CHUNK), edgeMetrics: chunk(EDGE_METRICS_CHUNK) }
  }

  async setPinned(runId: string, pinned: boolean): Promise<void> {
    await this.db.runs.update(runId, { pinned })
  }

  async delete(runId: string): Promise<void> {
    const { runs, runChunks } = this.db
    await this.db.transaction('rw', [runs, runChunks], async () => {
      await runs.delete(runId)
      await runChunks.where('runId').equals(runId).delete()
    })
  }
}
