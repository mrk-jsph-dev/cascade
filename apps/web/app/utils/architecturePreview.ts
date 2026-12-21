// Geometry for the static architecture preview: node boxes at their layout positions and
// orthogonal connectors between them (the same routing as the landing page's example), framed by
// a padded view box. Pure data so it can be tested without rendering.
import type { CascadeDocument, NodeKind } from '@cascade/model'
import type { ComponentTone } from '~/components/common/ComponentTile.vue'
import { connectorBetween } from '~/landing/demoGeometry'
import { layoutOf } from '~/studio/pages'
import { KIND_DESCRIPTION, KIND_LABEL, KIND_TONE } from '~/studio/kindCatalog'

export const PREVIEW_NODE_WIDTH = 200
export const PREVIEW_NODE_HEIGHT = 64
const PADDING = 40

export const NODE_TONE: Record<NodeKind, ComponentTone> = KIND_TONE

export const NODE_KIND_LABEL: Record<NodeKind, string> = KIND_LABEL

/** What each kind is for, in plain language: the palette's line, also used by the landing example. */
export const NODE_KIND_DESCRIPTION: Record<NodeKind, string> = KIND_DESCRIPTION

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
  /** SVG path data from the source's border to the target's. */
  path: string
  dashed: boolean
}

export interface PreviewGeometry {
  nodes: PreviewNode[]
  edges: PreviewEdge[]
  viewBox: string
}

/** Preview of one page (by default the first architecture page). */
export function previewGeometry(doc: CascadeDocument, pageId?: string): PreviewGeometry {
  const layout = layoutOf(doc, pageId)
  const positions = new Map(layout.nodes.map(p => [p.nodeId, p]))
  // Nodes without a stored position are laid out in a row below the positioned ones.
  const maxY = layout.nodes.reduce((max, p) => Math.max(max, p.y), 0)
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
    const box = (node: PreviewNode) => ({ x: node.x, y: node.y, width: PREVIEW_NODE_WIDTH, height: PREVIEW_NODE_HEIGHT })
    const { path } = connectorBetween(box(source), box(target))
    edges.push({ id: edge.id, path, dashed: edge.kind === 'publish' || edge.kind === 'consume' })
  }

  if (nodes.length === 0) return { nodes, edges, viewBox: `0 0 ${PREVIEW_NODE_WIDTH * 2} ${PREVIEW_NODE_HEIGHT * 2}` }
  const minX = Math.min(...nodes.map(n => n.x)) - PADDING
  const minY = Math.min(...nodes.map(n => n.y)) - PADDING
  const maxX = Math.max(...nodes.map(n => n.x + PREVIEW_NODE_WIDTH)) + PADDING
  const maxYBox = Math.max(...nodes.map(n => n.y + PREVIEW_NODE_HEIGHT)) + PADDING
  return { nodes, edges, viewBox: `${minX} ${minY} ${maxX - minX} ${maxYBox - minY}` }
}
