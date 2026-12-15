// Presentation of each component kind: palette entry, icon and tone. Kept apart from the pure
// document modules so they stay free of UI dependencies.
import type { NodeKind } from '@cascade/model'
import { Activity, Box, Cog, Database, Globe, Inbox, Layers, Zap, type LucideIcon } from '@lucide/vue'
import type { ComponentTone } from '~/components/common/ComponentTile.vue'
import { NODE_KIND_LABEL, NODE_TONE } from '~/utils/architecturePreview'

export interface NodeKindInfo {
  kind: NodeKind
  label: string
  description: string
  icon: LucideIcon
  tone: ComponentTone
  group: 'Compute' | 'Messaging' | 'Storage' | 'Other'
}

const info = (kind: NodeKind, description: string, icon: LucideIcon, group: NodeKindInfo['group']): NodeKindInfo =>
  ({ kind, label: NODE_KIND_LABEL[kind], description, icon, tone: NODE_TONE[kind], group })

/** In palette order. */
export const NODE_KINDS: readonly NodeKindInfo[] = [
  info('gateway', 'Entry point, routing, rate limiting', Layers, 'Compute'),
  info('service', 'Business service with HTTP or message operations', Box, 'Compute'),
  info('worker', 'Background processing of messages', Cog, 'Compute'),
  info('broker', 'Queues and topics, publish/subscribe', Inbox, 'Messaging'),
  info('database', 'Relational database (PostgreSQL or SQL Server)', Database, 'Storage'),
  info('cache', 'In-memory cache (Redis-compatible)', Zap, 'Storage'),
  info('trafficSource', 'Generates simulated load', Activity, 'Other'),
  info('external', 'Third-party HTTP API', Globe, 'Other'),
]

export const NODE_KIND_INFO = Object.fromEntries(NODE_KINDS.map(k => [k.kind, k])) as Record<NodeKind, NodeKindInfo>

export const PALETTE_GROUPS = ['Compute', 'Messaging', 'Storage', 'Other'] as const

/** MIME type of palette drags; the payload is the node kind. */
export const PALETTE_DRAG_TYPE = 'application/x-cascade-node-kind'
