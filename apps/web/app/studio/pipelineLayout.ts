// Where stages go on a pipeline page. Kept apart from the pipeline's other code, which loads only
// with a pipeline page, because adding the first one from any page lays out the stages it starts with.
import type { PipelineStage, StagePosition } from '@cascade/model'
import { NODE_HEIGHT, NODE_WIDTH } from './documentEdits'

const COLUMN_STEP = NODE_WIDTH + 100
export const ROW_STEP = NODE_HEIGHT + 58

/**
 * Stages in columns: each holds the stages whose dependencies all sit in earlier columns, in
 * document order. Stages caught in a cycle (which validation reports) share a last column.
 */
export function stageColumns(stages: readonly PipelineStage[]): PipelineStage[][] {
  const placed = new Set<string>()
  const ids = new Set(stages.map(s => s.id))
  const columns: PipelineStage[][] = []
  let remaining = [...stages]
  while (remaining.length > 0) {
    const ready = remaining.filter(s => s.dependsOn.every(d => placed.has(d) || !ids.has(d)))
    if (ready.length === 0) {
      columns.push(remaining)
      break
    }
    columns.push(ready)
    for (const s of ready) placed.add(s.id)
    remaining = remaining.filter(s => !placed.has(s.id))
  }
  return columns
}

/** A position for every stage: columns from left to right, each centred on the tallest one. */
export function placeAllStages(stages: readonly PipelineStage[]): StagePosition[] {
  const columns = stageColumns(stages)
  const tallest = Math.max(0, ...columns.map(c => c.length))
  const places = new Map(columns.flatMap((column, c) => column.map((stage, r) =>
    [stage.id, { stageId: stage.id, x: c * COLUMN_STEP, y: Math.round((r + (tallest - column.length) / 2) * ROW_STEP / 10) * 10 }] as const)))
  return stages.map(stage => places.get(stage.id)!)
}
