// Geometry for the static architecture preview: node boxes at their layout positions and
// orthogonal connectors between them (the same routing as the landing page's example), framed by
// a padded view box. Pure data so it can be tested without rendering.
import type { CascadeDocument, CloudService, NodeKind, PipelineStage } from '@cascade/model'
import type { ComponentTone } from '~/components/common/ComponentTile.vue'
import { connectorBetween } from '~/landing/demoGeometry'
import { designAreas, type DesignArea } from '~/studio/designArea'
import { layoutOf } from '~/studio/pages'
import { givenServiceName, UNNAMED_SERVICE } from '~/studio/serviceName'
import { KIND_TONE } from '~/studio/kindCatalog'

export const PREVIEW_NODE_WIDTH = 200
export const PREVIEW_NODE_HEIGHT = 64
const PADDING = 40

export const NODE_TONE: Record<NodeKind, ComponentTone> = KIND_TONE

export interface PreviewNode {
  id: string
  name: string
  tone: ComponentTone
  x: number
  y: number
}

export interface PreviewEdge {
  id: string
  /** SVG path data from the source's border to the target's. */
  path: string
  dashed: boolean
}

export interface PreviewGeometry {
  nodes: PreviewNode[]
  edges: PreviewEdge[]
  viewBox: string
}

interface Drawing {
  cards: Array<{ id: string, name: string, tone: ComponentTone }>
  positions: ReadonlyArray<{ id: string, x: number, y: number }>
  lines: Array<{ id: string, from: string, to: string, dashed: boolean }>
}

const STAGE_TONE: Record<PipelineStage['kind'], ComponentTone> = { build: 'storage', test: 'compute', scan: 'neutral', deploy: 'messaging', custom: 'neutral' }

/** Words of service ids that the catalog's names do not write as one capital and small letters. */
const SERVICE_WORDS: Record<string, string> = {
  agentcore: 'AgentCore', ai: 'AI', alb: 'ALB', api: 'API', cdn: 'CDN', cloudfront: 'CloudFront', cloudwatch: 'CloudWatch', db: 'DB', dns: 'DNS',
  dynamodb: 'DynamoDB', ecs: 'ECS', elasticache: 'ElastiCache', functions: 'functions', id: 'ID', mq: 'MQ', opensearch: 'OpenSearch',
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

/** What one design draws. A service's color depends on the catalog, which only the engine has, so services share one. */
function drawingOf(doc: CascadeDocument, area: DesignArea, pageId: string | undefined): Drawing {
  const page = doc.pages.find(p => p.id === pageId) ?? doc.pages.find(p => p.kind === area)
  const { services, connections, pipeline } = doc.design.delivery
  if (area === 'cloud') {
    return {
      cards: services.map(s => ({ id: s.id, name: plainServiceName(doc, s), tone: 'neutral' })),
      positions: (page?.layout.services ?? []).map(({ serviceId, x, y }) => ({ id: serviceId, x, y })),
      lines: connections.map(c => ({ id: c.id, from: c.from, to: c.to, dashed: false })),
    }
  }
  if (area === 'pipeline') {
    return {
      cards: pipeline.stages.map(s => ({ id: s.id, name: s.name, tone: STAGE_TONE[s.kind] })),
      positions: (page?.layout.stages ?? []).map(({ stageId, x, y }) => ({ id: stageId, x, y })),
      lines: pipeline.stages.flatMap(s => s.dependsOn.map(from => ({ id: `${from}-${s.id}`, from, to: s.id, dashed: false }))),
    }
  }
  return {
    cards: doc.nodes.map(node => ({ id: node.id, name: node.name, tone: NODE_TONE[node.kind] })),
    positions: layoutOf(doc, page?.id).nodes.map(({ nodeId, x, y }) => ({ id: nodeId, x, y })),
    lines: doc.edges.map(edge => ({ id: edge.id, from: edge.source.nodeId, to: edge.target.nodeId, dashed: edge.kind === 'publish' || edge.kind === 'consume' })),
  }
}

/** Preview of one design, by default the project's first, on its first page or the one given. */
export function previewGeometry(doc: CascadeDocument, area: DesignArea = designAreas(doc)[0]!, pageId?: string): PreviewGeometry {
  const { cards, positions, lines } = drawingOf(doc, area, pageId)
  const placed = new Map(positions.map(p => [p.id, p]))
  // Cards without a stored position are laid out in a row below the positioned ones.
  const maxY = positions.reduce((max, p) => Math.max(max, p.y), 0)
  let unplaced = 0
  const nodes: PreviewNode[] = cards.map((card) => {
    const { x, y } = placed.get(card.id) ?? { x: unplaced++ * (PREVIEW_NODE_WIDTH + 40), y: maxY + 160 }
    return { ...card, x, y }
  })
  const byId = new Map(nodes.map(node => [node.id, node]))

  const edges: PreviewEdge[] = []
  for (const { id, from, to, dashed } of lines) {
    const source = byId.get(from)
    const target = byId.get(to)
    if (!source || !target) continue
    const box = (node: PreviewNode) => ({ x: node.x, y: node.y, width: PREVIEW_NODE_WIDTH, height: PREVIEW_NODE_HEIGHT })
    edges.push({ id, path: connectorBetween(box(source), box(target)).path, dashed })
  }

  if (nodes.length === 0) return { nodes, edges, viewBox: `0 0 ${PREVIEW_NODE_WIDTH * 2} ${PREVIEW_NODE_HEIGHT * 2}` }
  const minX = Math.min(...nodes.map(n => n.x)) - PADDING
  const minY = Math.min(...nodes.map(n => n.y)) - PADDING
  const maxX = Math.max(...nodes.map(n => n.x + PREVIEW_NODE_WIDTH)) + PADDING
  const maxYBox = Math.max(...nodes.map(n => n.y + PREVIEW_NODE_HEIGHT)) + PADDING
  return { nodes, edges, viewBox: `${minX} ${minY} ${maxX - minX} ${maxYBox - minY}` }
}
