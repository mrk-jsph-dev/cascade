// Presentation of each component kind: palette entry with a plain-language line about what the
// kind is for, icon and tone. Kept apart from the pure document modules so they stay free of UI
// dependencies.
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
  info('gateway', 'Front door: receives outside requests and sends each to the right service', Layers, 'Compute'),
  info('service', 'Does the work: answers requests and handles messages', Box, 'Compute'),
  info('worker', 'Works through messages in the background, with no web address', Cog, 'Compute'),
  info('broker', 'Holds messages so services can work independently', Inbox, 'Messaging'),
  info('database', 'Stores data that must last (PostgreSQL or SQL Server)', Database, 'Storage'),
  info('cache', 'Keeps copies of data close by for faster reads (Redis-compatible)', Zap, 'Storage'),
  info('trafficSource', 'Sends simulated requests; used only in simulation', Activity, 'Other'),
  info('external', 'A service someone else runs, such as a payment provider', Globe, 'Other'),
]

export const NODE_KIND_INFO = Object.fromEntries(NODE_KINDS.map(k => [k.kind, k])) as Record<NodeKind, NodeKindInfo>

export const PALETTE_GROUPS = ['Compute', 'Messaging', 'Storage', 'Other'] as const

/** MIME type of palette drags; the payload is the node kind. */
export const PALETTE_DRAG_TYPE = 'application/x-cascade-node-kind'
