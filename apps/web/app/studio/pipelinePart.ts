// The pipeline stages of a page: how the canvas draws them, adds them and joins them. An arrow means
// that the stage it points at waits for the one it comes from. See canvasCards.ts for what each
// member is for. This loads when a page first shows a stage or someone looks for one to add.
import type { CascadeDocument, PipelineStage } from '@cascade/model'
import type { CatalogBundle } from '~/engine/catalog'
import type { CanvasPart } from './canvasCards'
import { cardId, selectionOf, waitLineId } from './cardIds'
import { placesOn } from './cards'
import { ownWords } from './cardText'
import {
  addStage, addStep, connectStages, findWait, reconnectStages, renameStage, waitProblem,
  type StageChoice, type StepChoice,
} from './pipelineCommands'
import { STAGE_KIND_LABEL } from './deliveryLabels'
import { pageOf, sizeOf } from './documentEdits'
import { findPractice, findStage, STAGE_COLOR, STAGE_ICON, stageSubtitle } from './pipelineStages'
import { boxesOf, carry, edgeHandles, nodeStatus, summarizeIssues, type ArchFlowNode, type FlowEdge, type FlowNode, type ProjectionInput } from './projection'
import { waitId } from './waitIds'

/** The palette value of a stage or a step: `stage:<kind>`, `practice:<catalog id>` or `stage-other:` with the user's words. */
export const pipelineValue = (choice: StageChoice) =>
  ('stage' in choice ? `stage:${choice.stage}` : 'practice' in choice ? `practice:${choice.practice}` : `stage-other:${choice.other}`)

function parse(value: string): StageChoice | undefined {
  const at = value.indexOf(':')
  const rest = value.slice(at + 1)
  switch (value.slice(0, at)) {
    case 'stage': return Object.hasOwn(STAGE_KIND_LABEL, rest) ? { stage: rest as PipelineStage['kind'] } : undefined
    case 'practice': return { practice: rest }
    case 'stage-other': return ownWords(rest) ? { other: ownWords(rest) } : undefined
    default: return undefined
  }
}

const isStep = (choice: StageChoice | undefined): choice is StepChoice => choice !== undefined && !('stage' in choice)

function projectStages(input: ProjectionInput): FlowNode[] {
  const { doc, editable } = input
  const { stages: issues } = summarizeIssues(input.issues)
  const stages = new Map(doc.design.delivery.pipeline.stages.map(s => [s.id, s]))
  return placesOn(pageOf(doc, input.pageId)).flatMap((place) => {
    const stage = place.kind === 'stage' ? stages.get(place.id) : undefined
    if (!stage) return []
    const id = cardId(place)
    const subtitle = stageSubtitle(doc, stage)
    const status = nodeStatus(issues.get(stage.id), input.validated)
    return [carry<ArchFlowNode>({
      id,
      type: 'arch',
      position: { x: place.x, y: place.y },
      data: { kind: 'stage', glyph: STAGE_ICON[stage.kind], name: stage.name, color: stage.color ?? STAGE_COLOR[stage.kind], subtitle, status, chips: input.annotations?.nodes.get(id), ...(stage.style ? { labelStyle: stage.style } : {}) },
      ...sizeOf(place),
      zIndex: place.layer ?? 0,
      draggable: editable,
      connectable: editable,
      ariaLabel: `${stage.name}, ${STAGE_KIND_LABEL[stage.kind]} stage, ${subtitle}${status ? `, ${status.label}` : ''}`,
    }, input.previousNodes.get(id))]
  })
}

function projectWaits(input: ProjectionInput): FlowEdge[] {
  const { doc } = input
  const boxes = boxesOf(input, 'stage')
  const { stages } = doc.design.delivery.pipeline
  const names = new Map(stages.map(s => [s.id, s.name]))
  return stages.flatMap(stage => stage.dependsOn.flatMap((from) => {
    const source = boxes.get(from)
    const target = boxes.get(stage.id)
    if (!source || !target || from === stage.id) return []
    const id = waitLineId(waitId(from, stage.id))
    return [carry<FlowEdge>({
      id,
      type: 'arch',
      source: cardId({ kind: 'stage', id: from }),
      target: cardId({ kind: 'stage', id: stage.id }),
      ...edgeHandles(source, target),
      data: { kind: 'wait', label: '', problem: null },
      // Lowercase for the same reason as the architecture's connections: SVG attribute names are case-sensitive.
      domAttributes: { tabindex: 0 },
      ariaLabel: `${stage.name} waits for ${names.get(from)}`,
    }, input.previousEdges.get(id))]
  }))
}

/** `catalog` is read on each call, because it can arrive after the page has opened. */
export function createStagePart(catalog: () => CatalogBundle | null): CanvasPart {
  const nameOf = (doc: CascadeDocument, id: string) => findStage(doc, id)?.name
  const addLabel = (value: string) => {
    const choice = parse(value)
    if (!choice) return 'stage'
    if ('stage' in choice) return `${STAGE_KIND_LABEL[choice.stage]} stage`
    return 'other' in choice ? choice.other : findPractice(catalog(), choice.practice)?.label ?? choice.practice
  }
  return {
    project: input => ({ nodes: projectStages(input), edges: projectWaits(input) }),
    nameOf,
    rename: renameStage,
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
      return { command, id: stageId }
    },
    connect(doc, from, to) {
      const selection = selectionOf([], [waitLineId(waitId(from, to))])
      if (findWait(doc, waitId(from, to))) {
        return { action: 'select', selection, message: `${nameOf(doc, to)} already waits for ${nameOf(doc, from)}. The arrow is selected.` }
      }
      const reason = waitProblem(doc.design.delivery.pipeline.stages, from, to)
      if (reason) return { action: 'refuse', reason }
      return { action: 'connect', command: connectStages(from, to).command, selection, message: `${nameOf(doc, to)} now waits for ${nameOf(doc, from)}.` }
    },
    reconnect: reconnectStages,
  }
}
