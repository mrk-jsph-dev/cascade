// Presentation of each component kind: the kind catalog (kindCatalog.ts) with its icons resolved
// to glyphs. Kept apart from the pure document modules so they stay free of UI dependencies.
import type { Node, NodeKind } from '@cascade/model'
import {
  Activity, AppWindow, Archive, Bell, Bot, Box, ChartBar, Cog, Cpu, Database, File, Globe, Inbox, KeyRound, Layers, Lock, Network, Route, Search,
  Smartphone, SquareFunction, User, Wrench, Zap, type LucideIcon,
} from '@lucide/vue'
import type { ComponentTone } from '~/components/common/ComponentTile.vue'
import { KIND_DEFINITIONS, type KindGroup, type KindIcon } from './kindCatalog'

export const KIND_ICON: Record<KindIcon, LucideIcon> = {
  activity: Activity,
  layers: Layers,
  box: Box,
  cog: Cog,
  inbox: Inbox,
  database: Database,
  zap: Zap,
  globe: Globe,
  appWindow: AppWindow,
  smartphone: Smartphone,
  function: SquareFunction,
  keyRound: KeyRound,
  archive: Archive,
  network: Network,
  route: Route,
  bot: Bot,
  wrench: Wrench,
  cpu: Cpu,
  file: File,
  lock: Lock,
  search: Search,
  user: User,
  bell: Bell,
  chart: ChartBar,
}

export interface NodeKindInfo {
  kind: NodeKind
  label: string
  description: string
  icon: LucideIcon
  tone: ComponentTone
  group: KindGroup
  simulated: boolean
}

/** In palette order. */
export const NODE_KINDS: readonly NodeKindInfo[] = KIND_DEFINITIONS.map(k => ({
  kind: k.kind, label: k.label, description: k.description, icon: KIND_ICON[k.icon], tone: k.tone, group: k.group, simulated: k.simulated,
}))

export const NODE_KIND_INFO = Object.fromEntries(NODE_KINDS.map(k => [k.kind, k])) as Record<NodeKind, NodeKindInfo>

export const PALETTE_GROUPS: readonly KindGroup[] = ['Compute', 'Messaging', 'Storage', 'Clients and edge', 'AI', 'Other']

/** The glyph a component is drawn with: its kind's, or for a custom component the one it chose. */
export function nodeIcon(node: Pick<Node, 'kind' | 'spec'>): LucideIcon {
  if (node.kind === 'custom') return KIND_ICON[(node.spec as { icon: KindIcon }).icon]
  return NODE_KIND_INFO[node.kind].icon
}

/** MIME type of palette drags; the payload is the node kind. */
export const PALETTE_DRAG_TYPE = 'application/x-cascade-node-kind'
