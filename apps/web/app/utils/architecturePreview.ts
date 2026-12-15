// Geometry for the static architecture preview: node boxes at their layout positions and straight
// edge segments between box borders, framed by a padded view box. Pure data so it can be tested
// without rendering.
import type { CascadeDocument, NodeKind } from '@cascade/model'
import type { ComponentTone } from '~/components/common/ComponentTile.vue'

export const PREVIEW_NODE_WIDTH = 200
export const PREVIEW_NODE_HEIGHT = 64
const PADDING = 40

export const NODE_TONE: Record<NodeKind, ComponentTone> = {
  trafficSource: 'neutral',
  gateway: 'neutral',
  external: 'neutral',
  service: 'compute',
  worker: 'compute',
  broker: 'messaging',
  cache: 'messaging',
  database: 'storage',
}

export const NODE_KIND_LABEL: Record<NodeKind, string> = {
  trafficSource: 'Traffic source',
  gateway: 'API gateway',
  service: 'Service',
  worker: 'Worker',
  broker: 'Message broker',
  database: 'Database',
  cache: 'Cache',
  external: 'External API',
}

export interface PreviewNode {
  id: string
  name: string
  kind: NodeKind
  tone: ComponentTone
  x: number
  y: number
}

export interface PreviewEdge {
  id: string
  x1: number
  y1: number
  x2: number
  y2: number
  dashed: boolean
}

export interface PreviewGeometry {
  nodes: PreviewNode[]
  edges: PreviewEdge[]
  viewBox: string
}

/** Point where the segment from a box's centre towards (tx, ty) leaves the box. */
function borderPoint(cx: number, cy: number, tx: number, ty: number): [number, number] {
  const dx = tx - cx
  const dy = ty - cy
  if (dx === 0 && dy === 0) return [cx, cy]
  const scale = Math.min(
    dx === 0 ? Number.POSITIVE_INFINITY : PREVIEW_NODE_WIDTH / 2 / Math.abs(dx),
    dy === 0 ? Number.POSITIVE_INFINITY : PREVIEW_NODE_HEIGHT / 2 / Math.abs(dy),
  )
  return [cx + dx * scale, cy + dy * scale]
}

export function previewGeometry(doc: CascadeDocument): PreviewGeometry {
  const positions = new Map(doc.layout.nodes.map(p => [p.nodeId, p]))
  // Nodes without a stored position are laid out in a row below the positioned ones.
  const maxY = doc.layout.nodes.reduce((max, p) => Math.max(max, p.y), 0)
  let unplaced = 0
  const nodes: PreviewNode[] = doc.nodes.map((node) => {
    const position = positions.get(node.id) ?? { x: unplaced++ * (PREVIEW_NODE_WIDTH + 40), y: maxY + 160 }
    return { id: node.id, name: node.name, kind: node.kind, tone: NODE_TONE[node.kind], x: position.x, y: position.y }
  })
  const byId = new Map(nodes.map(node => [node.id, node]))

  const edges: PreviewEdge[] = []
  for (const edge of doc.edges) {
    const source = byId.get(edge.source.nodeId)
    const target = byId.get(edge.target.nodeId)
    if (!source || !target) continue
    const sc = [source.x + PREVIEW_NODE_WIDTH / 2, source.y + PREVIEW_NODE_HEIGHT / 2] as const
    const tc = [target.x + PREVIEW_NODE_WIDTH / 2, target.y + PREVIEW_NODE_HEIGHT / 2] as const
    const [x1, y1] = borderPoint(sc[0], sc[1], tc[0], tc[1])
    const [x2, y2] = borderPoint(tc[0], tc[1], sc[0], sc[1])
    edges.push({ id: edge.id, x1, y1, x2, y2, dashed: edge.kind === 'publish' || edge.kind === 'consume' })
  }

  if (nodes.length === 0) return { nodes, edges, viewBox: `0 0 ${PREVIEW_NODE_WIDTH * 2} ${PREVIEW_NODE_HEIGHT * 2}` }
  const minX = Math.min(...nodes.map(n => n.x)) - PADDING
  const minY = Math.min(...nodes.map(n => n.y)) - PADDING
  const maxX = Math.max(...nodes.map(n => n.x + PREVIEW_NODE_WIDTH)) + PADDING
  const maxYBox = Math.max(...nodes.map(n => n.y + PREVIEW_NODE_HEIGHT)) + PADDING
  return { nodes, edges, viewBox: `${minX} ${minY} ${maxX - minX} ${maxYBox - minY}` }
}
