// Presentation of each component kind: palette entry with a plain-language line about what the
// kind is for, icon and tone. Kept apart from the pure document modules so they stay free of UI
// dependencies.
import type { NodeKind } from '@cascade/model'
import { Activity, Box, Cog, Database, Globe, Inbox, Layers, Zap, type LucideIcon } from '@lucide/vue'
import type { ComponentTone } from '~/components/common/ComponentTile.vue'
import { NODE_KIND_DESCRIPTION, NODE_KIND_LABEL, NODE_TONE } from '~/utils/architecturePreview'

export interface NodeKindInfo {
  kind: NodeKind
  label: string
  description: string
  icon: LucideIcon
  tone: ComponentTone
  group: 'Compute' | 'Messaging' | 'Storage' | 'Other'
}

const info = (kind: NodeKind, icon: LucideIcon, group: NodeKindInfo['group']): NodeKindInfo =>
  ({ kind, label: NODE_KIND_LABEL[kind], description: NODE_KIND_DESCRIPTION[kind], icon, tone: NODE_TONE[kind], group })

/** In palette order. */
export const NODE_KINDS: readonly NodeKindInfo[] = [
  info('gateway', Layers, 'Compute'),
  info('service', Box, 'Compute'),
  info('worker', Cog, 'Compute'),
  info('broker', Inbox, 'Messaging'),
  info('database', Database, 'Storage'),
  info('cache', Zap, 'Storage'),
  info('trafficSource', Activity, 'Other'),
  info('external', Globe, 'Other'),
]

export const NODE_KIND_INFO = Object.fromEntries(NODE_KINDS.map(k => [k.kind, k])) as Record<NodeKind, NodeKindInfo>

export const PALETTE_GROUPS = ['Compute', 'Messaging', 'Storage', 'Other'] as const

/** MIME type of palette drags; the payload is the node kind. */
export const PALETTE_DRAG_TYPE = 'application/x-cascade-node-kind'
