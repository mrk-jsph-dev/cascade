// The canvas adapter of pipeline pages: the cards are the pipeline's stages, and an arrow means that
// the stage it points at waits for the one it comes from. See canvasAdapter.ts for what each member
// is for.
import type { CascadeDocument, PipelineStage } from '@cascade/model'
import type { CatalogBundle } from '~/engine/catalog'
import type { CanvasAdapter } from './canvasAdapter'
import { ownWords } from './cardText'
import {
  addStage, addStep, connectStages, dragStages, findWait, frameStages, moveStageGroup, moveStages, reconnectStages, renameStage, showStage, waitProblem,
  type StageChoice, type StepChoice,
} from './pipelineCommands'
import { STAGE_KIND_LABEL } from './deliveryLabels'
import { layoutOf, NODE_HEIGHT, NODE_WIDTH } from './documentEdits'
import { findPractice, findStage, STAGE_COLOR, STAGE_ICON, stageSubtitle } from './pipelineStages'
import { carry, edgeHandles, nodeStatus, projectNodes, type ArchFlowNode, type FlowEdge, type FlowNode, type ProjectionInput } from './projection'
import { waitId } from './selectionState'

/**
 * Drag data of a palette entry. The value is `stage:<kind>`, `practice:<catalog id>` or
 * `other:<the user's words>`. An entry a stage can take also sets the second type, because while
 * something is dragged a page can read the types but not the values.
 */
export const PIPELINE_DRAG_TYPE = 'application/x-cascade-pipeline'
export const STEP_DRAG_TYPE = 'application/x-cascade-pipeline-step'

export const pipelineValue = (choice: StageChoice) =>
  ('stage' in choice ? `stage:${choice.stage}` : 'practice' in choice ? `practice:${choice.practice}` : `other:${choice.other}`)

function parse(value: string): StageChoice | undefined {
  const at = value.indexOf(':')
  const rest = value.slice(at + 1)
  switch (value.slice(0, at)) {
    case 'stage': return Object.hasOwn(STAGE_KIND_LABEL, rest) ? { stage: rest as PipelineStage['kind'] } : undefined
    case 'practice': return { practice: rest }
    case 'other': return ownWords(rest) ? { other: ownWords(rest) } : undefined
    default: return undefined
  }
}

const isStep = (choice: StageChoice | undefined): choice is StepChoice => choice !== undefined && !('stage' in choice)

/** The findings about each stage, which name it by its place in the design. */
function stageIssues(input: ProjectionInput): Map<number, { errors: number, warnings: number }> {
  const found = new Map<number, { errors: number, warnings: number }>()
  for (const { severity, target } of input.issues) {
    const index = /^\/design\/delivery\/pipeline\/stages\/(\d+)(?:\/|$)/.exec(target.path)?.[1]
    if (index === undefined || severity === 'info') continue
    const entry = found.get(Number(index)) ?? { errors: 0, warnings: 0 }
    if (severity === 'error') entry.errors++
    else entry.warnings++
    found.set(Number(index), entry)
  }
  return found
}

function projectStages(input: ProjectionInput): FlowNode[] {
  const { doc, editable } = input
  const issues = stageIssues(input)
  const { stages } = doc.design.delivery.pipeline
  return (layoutOf(doc, input.pageId).stages ?? []).flatMap(({ stageId, x, y }) => {
    const index = stages.findIndex(s => s.id === stageId)
    const stage = stages[index]
    if (!stage) return []
    const subtitle = stageSubtitle(doc, stage)
    const status = nodeStatus(issues.get(index), input.validated)
    return [carry<ArchFlowNode>({
      id: stageId,
      type: 'arch',
      position: { x, y },
      data: { kind: 'stage', glyph: STAGE_ICON[stage.kind], name: stage.name, color: STAGE_COLOR[stage.kind], subtitle, status },
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
      draggable: editable,
      connectable: editable,
      ariaLabel: `${stage.name}, ${STAGE_KIND_LABEL[stage.kind]} stage, ${subtitle}${status ? `, ${status.label}` : ''}`,
    }, input.previousNodes.get(stageId))]
  })
}

function projectWaits(input: ProjectionInput): FlowEdge[] {
  const { doc } = input
  const positions = new Map((layoutOf(doc, input.pageId).stages ?? []).map(p => [p.stageId, p]))
  const { stages } = doc.design.delivery.pipeline
  const names = new Map(stages.map(s => [s.id, s.name]))
  return stages.flatMap(stage => stage.dependsOn.flatMap((from) => {
    const source = positions.get(from)
    const target = positions.get(stage.id)
    if (!source || !target || from === stage.id) return []
    const id = waitId(from, stage.id)
    return [carry<FlowEdge>({
      id,
      type: 'arch',
      source: from,
      target: stage.id,
      ...edgeHandles(source, target),
      data: { kind: 'wait', label: '', problem: null },
      // Lowercase for the same reason as the architecture's connections: SVG attribute names are case-sensitive.
      domAttributes: { tabindex: 0 },
      ariaLabel: `${stage.name} waits for ${names.get(from)}`,
    }, input.previousEdges.get(id))]
  }))
}

/** `catalog` is read on each call, because it can arrive after the page has opened. */
export function createPipelineAdapter(catalog: () => CatalogBundle | null): CanvasAdapter {
  const nameOf = (doc: CascadeDocument, id: string) => findStage(doc, id)?.name
  const addLabel = (value: string) => {
    const choice = parse(value)
    if (!choice) return 'stage'
    if ('stage' in choice) return `${STAGE_KIND_LABEL[choice.stage]} stage`
    return 'other' in choice ? choice.other : findPractice(catalog(), choice.practice)?.label ?? choice.practice
  }
  return {
    label: 'Pipeline canvas',
    noun: 'stage',
    arrowTarget: 'stage',
    ownWelcome: true,
    placeHint: 'click a stage to add it there, or an empty place for a new stage. Escape cancels.',
    placed: page => page?.layout.stages?.map(({ stageId, x, y }) => ({ id: stageId, x, y })) ?? [],
    // Groups, shapes and notes are drawn as on any page; a pipeline page places no components.
    project: input => ({ nodes: [...projectNodes(input), ...projectStages(input)], edges: projectWaits(input) }),
    nameOf,
    groupOf: (doc, id) => findStage(doc, id)?.groupId,
    members: (doc, groupId) => doc.design.delivery.pipeline.stages.filter(s => s.groupId === groupId).map(s => s.id),
    sourceOf: (doc, id) => findWait(doc, id)?.from.id,
    selected: ({ stageIds = [], waitIds = [] }) => ({ cards: stageIds, edges: waitIds }),
    selection: (stageIds, waitIds) => ({ nodeIds: [], edgeIds: [], ...(stageIds.length ? { stageIds } : {}), ...(waitIds.length ? { waitIds } : {}) }),
    dragType: PIPELINE_DRAG_TYPE,
    cardDragType: STEP_DRAG_TYPE,
    accepts(value) {
      const choice = parse(value)
      return choice !== undefined && (!('practice' in choice) || findPractice(catalog(), choice.practice) !== undefined)
    },
    addLabel,
    addTo(value, stageId, doc) {
      const choice = parse(value)
      const stage = findStage(doc, stageId)
      if (!isStep(choice) || !stage) return undefined
      const approval = 'practice' in choice && findPractice(catalog(), choice.practice)?.takes === 'environment'
      const environment = doc.design.delivery.environments.find(e => e.id === stage.environmentId)?.name
      return { command: addStep(stageId, choice, catalog()), message: approval ? `Deployments to ${environment} now need an approval.` : `Added ${addLabel(value)} to ${stage.name}.` }
    },
    add(value, at, page) {
      const { command, stageId } = addStage(parse(value)!, at, catalog(), page.id)
      return { command, id: stageId, label: addLabel(value) }
    },
    async addConnected(value, at, source, page) {
      const { command, stageId } = addStage(parse(value)!, at, catalog(), page.id)
      const { command: connection } = connectStages(source, stageId)
      return {
        command: { label: 'Add and connect stage', apply: doc => connection.apply(command.apply(doc)) },
        id: stageId,
        announce: (_before, after) => `Added ${nameOf(after, stageId)}, which waits for ${nameOf(after, source)}.`,
      }
    },
    show: (id, at, page) => ({ command: showStage(id, at, page.id), message: 'It is the same stage everywhere in this design.' }),
    move: moveStages,
    drag: dragStages,
    moveGroup: moveStageGroup,
    frame: (rect, pageId) => frameStages(rect, pageId),
    rename: renameStage,
    canConnect: (doc, source, target) => !findWait(doc, waitId(source, target)) && waitProblem(doc.design.delivery.pipeline.stages, source, target) === undefined,
    preview: (doc, source) => {
      const { stages } = doc.design.delivery.pipeline
      return new Map(stages.filter(s => s.id !== source)
        .map(s => [s.id, s.dependsOn.includes(source) || waitProblem(stages, source, s.id) ? 'blocked' as const : 'connect' as const]))
    },
    connect(doc, source, target) {
      if (source === target) return { action: 'none' }
      if (findWait(doc, waitId(source, target))) {
        return { action: 'select', edgeId: waitId(source, target), message: `${nameOf(doc, target)} already waits for ${nameOf(doc, source)}. The arrow is selected.` }
      }
      const reason = waitProblem(doc.design.delivery.pipeline.stages, source, target)
      if (reason) return { action: 'refuse', reason }
      return { action: 'connect', ...connectStages(source, target), message: `${nameOf(doc, target)} now waits for ${nameOf(doc, source)}.`, notify: false }
    },
    reconnect: reconnectStages,
  }
}
