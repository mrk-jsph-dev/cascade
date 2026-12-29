// How the canvas names what it draws. A service often has the id of the component it runs, so the
// canvas's own ids carry the kind of a service, a stage, a group and a drawing; a component and its
// connections keep their ids as they are. Document ids never contain ":" or ">", so these can
// always be read back.
import type { ArrowEnd } from '@cascade/model'
import type { StudioSelection } from '~/composables/useStudio'
import type { CardRef } from './cards'

export const GROUP_NODE_PREFIX = 'group:'
export const ANNOTATION_NODE_PREFIX = 'annotation:'
/** In place of a group's id: everything on the page. Never the id of a group in a document. */
export const WHOLE_PAGE = '*'
const LINK_PREFIX = 'link:'
const RUNS_PREFIX = 'runs:'
const WAIT_PREFIX = 'wait:'

export const cardId = ({ kind, id }: CardRef) => (kind === 'component' ? id : `${kind}:${id}`)

/** The card a node of the canvas shows; undefined for a group or a drawing. */
export function parseCardId(nodeId: string | null | undefined): CardRef | undefined {
  if (!nodeId) return undefined
  const at = nodeId.indexOf(':')
  if (at < 0) return { kind: 'component', id: nodeId }
  const kind = nodeId.slice(0, at)
  return kind === 'service' || kind === 'stage' ? { kind, id: nodeId.slice(at + 1) } : undefined
}

export const linkLineId = (connectionId: string) => `${LINK_PREFIX}${connectionId}`
/** `id` from `runId`. */
export const runLineId = (id: string) => `${RUNS_PREFIX}${id}`
/** `id` from `waitId`. */
export const waitLineId = (id: string) => `${WAIT_PREFIX}${id}`

/** The canvas node an arrow end names. */
export const endNodeId = ({ kind, id }: ArrowEnd) =>
  (kind === 'shape' ? `${ANNOTATION_NODE_PREFIX}${id}` : kind === 'group' ? `${GROUP_NODE_PREFIX}${id}` : cardId({ kind, id }))

/** What a node of the canvas is to an arrow. The card of a whole page is nothing an arrow can hold on to: it is alone there. */
export function endOf(nodeId: string | null | undefined): ArrowEnd | undefined {
  if (nodeId?.startsWith(ANNOTATION_NODE_PREFIX)) return { kind: 'shape', id: nodeId.slice(ANNOTATION_NODE_PREFIX.length) }
  if (nodeId?.startsWith(GROUP_NODE_PREFIX)) return nodeId.endsWith(WHOLE_PAGE) ? undefined : { kind: 'group', id: nodeId.slice(GROUP_NODE_PREFIX.length) }
  return parseCardId(nodeId)
}

/** What nodes and lines of the canvas stand for, as the studio's selection. */
export function selectionOf(nodeIds: readonly string[], lineIds: readonly string[] = []): StudioSelection {
  const ids = { nodeIds: [] as string[], serviceIds: [] as string[], stageIds: [] as string[], annotationIds: [] as string[], edgeIds: [] as string[], connectionIds: [] as string[], runIds: [] as string[], waitIds: [] as string[] }
  const groups: string[] = []
  for (const nodeId of nodeIds) {
    const card = parseCardId(nodeId)
    if (card) ids[card.kind === 'component' ? 'nodeIds' : card.kind === 'service' ? 'serviceIds' : 'stageIds'].push(card.id)
    else if (nodeId.startsWith(GROUP_NODE_PREFIX)) groups.push(nodeId.slice(GROUP_NODE_PREFIX.length))
    else ids.annotationIds.push(nodeId.slice(ANNOTATION_NODE_PREFIX.length))
  }
  for (const line of lineIds) {
    if (line.startsWith(LINK_PREFIX)) ids.connectionIds.push(line.slice(LINK_PREFIX.length))
    else if (line.startsWith(RUNS_PREFIX)) ids.runIds.push(line.slice(RUNS_PREFIX.length))
    else if (line.startsWith(WAIT_PREFIX)) ids.waitIds.push(line.slice(WAIT_PREFIX.length))
    else ids.edgeIds.push(line)
  }
  const { nodeIds: components, edgeIds, ...rest } = ids
  return {
    nodeIds: components,
    edgeIds,
    // A group is selected on its own; its frame in a box selection stands for the cards inside.
    ...(groups.length === 1 && nodeIds.length === 1 ? { groupId: groups[0] } : {}),
    ...Object.fromEntries(Object.entries(rest).filter(([, list]) => list.length > 0)),
  }
}

/** The cards of a selection. */
export const cardsOf = ({ nodeIds, serviceIds = [], stageIds = [] }: StudioSelection): CardRef[] => [
  ...nodeIds.map(id => ({ kind: 'component' as const, id })),
  ...serviceIds.map(id => ({ kind: 'service' as const, id })),
  ...stageIds.map(id => ({ kind: 'stage' as const, id })),
]

/** The canvas's nodes and lines that a selection covers. */
export function canvasIdsOf(selection: StudioSelection): { nodes: string[], lines: string[] } {
  const { edgeIds, connectionIds = [], runIds = [], waitIds = [], annotationIds = [], groupId } = selection
  return {
    nodes: [...cardsOf(selection).map(cardId), ...annotationIds.map(id => `${ANNOTATION_NODE_PREFIX}${id}`), ...(groupId ? [`${GROUP_NODE_PREFIX}${groupId}`] : [])],
    lines: [...edgeIds, ...connectionIds.map(linkLineId), ...runIds.map(runLineId), ...waitIds.map(waitLineId)],
  }
}
