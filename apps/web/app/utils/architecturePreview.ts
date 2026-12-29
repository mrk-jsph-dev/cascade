// Geometry for the static preview of a page: its cards and boxes at their places and sizes, and
// orthogonal connectors between them (see connector.ts), framed by
// a padded view box. Pure data so it can be tested without rendering.
import type { Annotation, CascadeDocument, CloudService, NodeKind, Page, PipelineStage } from '@cascade/model'
import type { ComponentTone } from '~/components/common/ComponentTile.vue'
import { connectorBetween } from '~/utils/connector'
import { areaOfDrawing, boxOfItem, cardKey, closedBox, placesOn, sizeOf, spanOf } from '~/studio/placement'
import { givenServiceName, UNNAMED_SERVICE } from '~/studio/serviceName'
import { KIND_TONE } from '~/studio/kindCatalog'

const PADDING = 40

export const NODE_TONE: Record<NodeKind, ComponentTone> = KIND_TONE

export interface PreviewNode {
  id: string
  name: string
  tone: ComponentTone
  x: number
  y: number
  width: number
  height: number
  /** What was drawn, for a drawing, which has no icon. */
  drawn?: Exclude<Annotation['shape'], 'arrow' | 'draw'>
}

export interface PreviewEdge {
  id: string
  /** SVG path data from the source's border to the target's. */
  path: string
  dashed: boolean
  /** A line without a head. */
  plain?: boolean
}

export interface PreviewGeometry {
  nodes: PreviewNode[]
  edges: PreviewEdge[]
  viewBox: string
}

const STAGE_TONE: Record<PipelineStage['kind'], ComponentTone> = { build: 'storage', test: 'compute', scan: 'neutral', deploy: 'messaging', custom: 'neutral' }

/** Words of service ids that the catalog's names do not write as one capital and small letters. */
const SERVICE_WORDS: Record<string, string> = {
  agentcore: 'AgentCore', ai: 'AI', alb: 'ALB', api: 'API', cdn: 'CDN', cloudfront: 'CloudFront', cloudwatch: 'CloudWatch', db: 'DB', dns: 'DNS',
  dynamodb: 'DynamoDB', ecr: 'ECR', ecs: 'ECS', elasticache: 'ElastiCache', functions: 'functions', id: 'ID', mq: 'MQ', opensearch: 'OpenSearch',
  otel: 'OpenTelemetry', pool: 'pool', postgresql: 'PostgreSQL',
  pubsub: 'Pub/Sub', rabbitmq: 'RabbitMQ', rds: 'RDS', sql: 'SQL', sqlserver: 'SQL Server', vpc: 'VPC', worker: 'worker', yarp: 'YARP',
}

/** The words of a service id without its cloud: `azure-container-apps` becomes "Container Apps". */
export function serviceIdWords(id: string): string {
  const words = id.replace(/^(azure|aws|gcp|google)-/, '').split('-').map(word => SERVICE_WORDS[word] ?? capitalized(word))
  return [capitalized(words[0]!), ...words.slice(1)].join(' ')
}

function capitalized(word: string): string {
  return word.replace(/^./, first => first.toUpperCase())
}

/** A service's name without the catalog, which only the engine has: the design's own name, else the words of its id. */
function plainServiceName(doc: CascadeDocument, service: CloudService): string {
  return givenServiceName(doc, service) ?? service.customService
    ?? (service.mappingId === undefined ? UNNAMED_SERVICE : serviceIdWords(service.mappingId))
}

const holdsSomething = (page: Page) => placesOn(page).length + page.annotations.length > 0

/** Preview of one page, by default the first that shows something. A service's color depends on the catalog, which only the engine has, so services share one. */
export function previewGeometry(doc: CascadeDocument, page: Page | undefined = doc.pages.find(holdsSomething)): PreviewGeometry {
  if (page?.layout.collapsed) {
    const area = spanOf([...placesOn(page).map(p => ({ x: p.x, y: p.y, ...sizeOf(p) })), ...page.annotations.map(areaOfDrawing), ...page.layout.groups])
    if (area) return framed([{ id: 'page', name: doc.pages.length === 1 ? doc.name : page.name, tone: 'neutral', ...closedBox(area) }], [])
  }
  const { services, connections, pipeline } = doc.design.delivery
  const cards = new Map<string, { name: string, tone: ComponentTone }>([
    ...doc.nodes.map(n => [cardKey({ kind: 'component', id: n.id }), { name: n.name, tone: NODE_TONE[n.kind] }] as const),
    ...services.map(s => [cardKey({ kind: 'service', id: s.id }), { name: plainServiceName(doc, s), tone: 'neutral' as const }] as const),
    ...pipeline.stages.map(s => [cardKey({ kind: 'stage', id: s.id }), { name: s.name, tone: STAGE_TONE[s.kind] }] as const),
  ])
  // A closed group is one card, as on the canvas, and lines to what is inside end at it.
  const closed = new Map((page?.layout.groups ?? []).filter(g => g.collapsed).map(g => [g.groupId, g]))
  const groupOf = new Map([
    ...doc.nodes.map(n => [cardKey({ kind: 'component', id: n.id }), n.groupId] as const),
    ...services.map(s => [cardKey({ kind: 'service', id: s.id }), s.groupId] as const),
    ...pipeline.stages.map(s => [cardKey({ kind: 'stage', id: s.id }), s.groupId] as const),
  ])
  const shownAs = (key: string) => {
    const group = groupOf.get(key)
    return group !== undefined && closed.has(group) ? `group:${group}` : key
  }
  const annotations = (page?.annotations ?? []).filter(a => a.groupId === undefined || !closed.has(a.groupId))
  const nodes: PreviewNode[] = [
    ...doc.groups.flatMap((group): PreviewNode[] => {
      const area = closed.get(group.id)
      return area ? [{ id: `group:${group.id}`, name: group.name, tone: 'neutral', ...closedBox(area) }] : []
    }),
    ...annotations.flatMap((a): PreviewNode[] => {
      if (a.shape === 'arrow' || a.shape === 'draw') return []
      const box = boxOfItem(page, { kind: 'shape', id: a.id })
      return box ? [{ id: `shape:${a.id}`, name: a.text.split('\n')[0]!, tone: 'neutral', ...box, drawn: a.shape }] : []
    }),
    ...placesOn(page).flatMap((place): PreviewNode[] => {
      const card = cards.get(cardKey(place))
      return card && shownAs(cardKey(place)) === cardKey(place) ? [{ id: cardKey(place), ...card, x: place.x, y: place.y, ...sizeOf(place) }] : []
    }),
  ]
  const byId = new Map(nodes.map(node => [node.id, node]))

  const lines = [
    ...doc.edges.map(e => ({ id: e.id, from: `component:${e.source.nodeId}`, to: `component:${e.target.nodeId}`, dashed: e.kind === 'publish' || e.kind === 'consume' })),
    ...connections.map(c => ({ id: `link:${c.id}`, from: `service:${c.from}`, to: `service:${c.to}`, dashed: false })),
    ...services.flatMap(s => s.nodeIds.map(id => ({ id: `runs:${s.id}:${id}`, from: `component:${id}`, to: `service:${s.id}`, dashed: true }))),
    ...pipeline.stages.flatMap(s => s.dependsOn.map(from => ({ id: `wait:${from}-${s.id}`, from: `stage:${from}`, to: `stage:${s.id}`, dashed: false }))),
  ]
  const edges: PreviewEdge[] = lines.flatMap(({ id, from, to, dashed }) => {
    const source = byId.get(shownAs(from))
    const target = byId.get(shownAs(to))
    return source && target && source !== target ? [{ id, path: connectorBetween(source, target).path, dashed }] : []
  })
  // An arrow is stored with the way it takes, so it is drawn as it is.
  const drawn = annotations.flatMap(a => (a.points?.length ? [{ id: a.id, points: a.points, plain: a.shape === 'draw' || a.style?.arrowheads === 'none' }] : []))
  edges.push(...drawn.map(({ id, points, plain }) => ({ id: `shape:${id}`, path: `M${points.map(p => `${p.x} ${p.y}`).join('L')}`, dashed: false, ...(plain ? { plain } : {}) })))

  return framed(nodes, edges, drawn.flatMap(d => d.points))
}

/** The view box around cards, boxes and drawn lines. */
function framed(nodes: PreviewNode[], edges: PreviewEdge[], points: readonly { x: number, y: number }[] = []): PreviewGeometry {
  const corners = [...nodes.flatMap(n => [{ x: n.x, y: n.y }, { x: n.x + n.width, y: n.y + n.height }]), ...points]
  if (corners.length === 0) return { nodes, edges, viewBox: '0 0 400 128' }
  const minX = Math.min(...corners.map(p => p.x)) - PADDING
  const minY = Math.min(...corners.map(p => p.y)) - PADDING
  const maxX = Math.max(...corners.map(p => p.x)) + PADDING
  const maxY = Math.max(...corners.map(p => p.y)) + PADDING
  return { nodes, edges, viewBox: `${minX} ${minY} ${maxX - minX} ${maxY - minY}` }
}

/** About 12 px a character at the preview's 22 px text. */
const CHARACTER = 12

/** A name on at most two lines that fit the width, broken between words and cut off if it is longer. */
export function nameLines(name: string, width: number): string[] {
  const room = Math.max(3, Math.floor(width / CHARACTER))
  const cut = (text: string) => (text.length > room ? `${text.slice(0, room - 1).trimEnd()}…` : text)
  if (name.length <= room) return [name]
  const space = name.lastIndexOf(' ', room)
  return space > 0 ? [name.slice(0, space), cut(name.slice(space + 1))] : [cut(name)]
}
