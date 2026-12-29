// Component kinds as data. Everything the studio shows or decides per kind (names, the palette
// line, tone, group, icon, how it connects, and which inspector sections apply) comes from
// this table, so adding a kind means adding a row here plus its schema definition, not editing
// conditionals across the UI. The module has no UI dependencies: icons are named by key and
// resolved to components in nodeKinds.ts.
import type { ColorToken, CustomIcon, NodeKind } from '@cascade/model'

export type KindTone = 'compute' | 'messaging' | 'storage' | 'neutral'
export type KindGroup = 'Compute' | 'Messaging' | 'Storage' | 'Clients and edge' | 'AI' | 'Other'

/** Icons a kind (or a custom component) can be drawn with; nodeKinds.ts maps each to its glyph. */
export type KindIcon
  = | 'activity' | 'layers' | 'box' | 'cog' | 'inbox' | 'database' | 'zap' | 'globe'
    | 'appWindow' | 'smartphone' | 'function' | 'keyRound' | 'archive' | 'network'
    | 'route' | 'bot' | 'wrench'
    | CustomIcon

/**
 * Inspector sections, in display order. A kind lists the ones that apply; NodeInspector renders
 * each listed section and nothing else.
 */
export type InspectorSection
  = | 'general' | 'technology' | 'requirements' | 'custom' | 'structure' | 'channels' | 'operations' | 'pages' | 'identity' | 'danger'

export interface KindDefinition {
  kind: NodeKind
  label: string
  /** The label with its indefinite article, lower case, for messages. */
  phrase: string
  /** What the kind is for, in plain language: the palette's line. */
  description: string
  /** Default display name of a new component, also the base of derived names and slugs. */
  defaultName: string
  tone: KindTone
  group: KindGroup
  icon: KindIcon
  /**
   * Whether the connections of this kind say how they work (HTTP, publish, SQL and so on). Other
   * kinds connect to anything by "uses", with the user's words for what that means.
   */
  protocol: boolean
  inspector: readonly InspectorSection[]
}

const PROTOCOL_SECTIONS: readonly InspectorSection[] = ['general', 'technology', 'requirements', 'structure', 'channels', 'operations', 'pages', 'identity', 'danger']
const DESCRIBED_SECTIONS: readonly InspectorSection[] = ['general', 'technology', 'requirements', 'pages', 'identity', 'danger']

/** In palette order. */
export const KIND_DEFINITIONS: readonly KindDefinition[] = [
  { kind: 'gateway', label: 'API gateway', phrase: 'an API gateway', description: 'Front door: receives outside requests and sends each to the right service', defaultName: 'API Gateway', tone: 'neutral', group: 'Compute', icon: 'layers', protocol: true, inspector: PROTOCOL_SECTIONS },
  { kind: 'service', label: 'Service', phrase: 'a service', description: 'Does the work: answers requests and handles messages', defaultName: 'Service', tone: 'compute', group: 'Compute', icon: 'box', protocol: true, inspector: PROTOCOL_SECTIONS },
  { kind: 'worker', label: 'Worker', phrase: 'a worker', description: 'Works through messages in the background, with no web address', defaultName: 'Worker', tone: 'compute', group: 'Compute', icon: 'cog', protocol: true, inspector: PROTOCOL_SECTIONS },
  { kind: 'function', label: 'Function', phrase: 'a function', description: 'Code that runs on demand when an event or request arrives', defaultName: 'Function', tone: 'compute', group: 'Compute', icon: 'function', protocol: false, inspector: DESCRIBED_SECTIONS },
  { kind: 'broker', label: 'Message broker', phrase: 'a message broker', description: 'Holds messages so services can work independently', defaultName: 'Message Broker', tone: 'messaging', group: 'Messaging', icon: 'inbox', protocol: true, inspector: PROTOCOL_SECTIONS },
  { kind: 'database', label: 'Database', phrase: 'a database', description: 'Stores data that must last (PostgreSQL or SQL Server)', defaultName: 'Database', tone: 'storage', group: 'Storage', icon: 'database', protocol: true, inspector: PROTOCOL_SECTIONS },
  { kind: 'cache', label: 'Cache', phrase: 'a cache', description: 'Keeps copies of data close by for faster reads (Redis-compatible)', defaultName: 'Cache', tone: 'messaging', group: 'Storage', icon: 'zap', protocol: true, inspector: PROTOCOL_SECTIONS },
  { kind: 'objectStorage', label: 'Object storage', phrase: 'an object storage', description: 'Stores files and other unstructured objects', defaultName: 'Object Storage', tone: 'storage', group: 'Storage', icon: 'archive', protocol: false, inspector: DESCRIBED_SECTIONS },
  { kind: 'webApp', label: 'Web app', phrase: 'a web app', description: 'The front end people use in a browser', defaultName: 'Web App', tone: 'neutral', group: 'Clients and edge', icon: 'appWindow', protocol: false, inspector: DESCRIBED_SECTIONS },
  { kind: 'mobileApp', label: 'Mobile app', phrase: 'a mobile app', description: 'An app people install on a phone or tablet', defaultName: 'Mobile App', tone: 'neutral', group: 'Clients and edge', icon: 'smartphone', protocol: false, inspector: DESCRIBED_SECTIONS },
  { kind: 'cdn', label: 'CDN', phrase: 'a CDN', description: 'Serves cached content from locations near users', defaultName: 'CDN', tone: 'neutral', group: 'Clients and edge', icon: 'network', protocol: false, inspector: DESCRIBED_SECTIONS },
  { kind: 'identityProvider', label: 'Identity provider', phrase: 'an identity provider', description: 'Signs users in and issues tokens', defaultName: 'Identity Provider', tone: 'neutral', group: 'Clients and edge', icon: 'keyRound', protocol: false, inspector: DESCRIBED_SECTIONS },
  { kind: 'modelProvider', label: 'Model provider', phrase: 'a model provider', description: 'Runs the AI models your system calls', defaultName: 'Model Provider', tone: 'neutral', group: 'AI', icon: 'cpu', protocol: false, inspector: DESCRIBED_SECTIONS },
  { kind: 'modelGateway', label: 'Model gateway', phrase: 'a model gateway', description: 'Routes and controls requests to AI models', defaultName: 'Model Gateway', tone: 'neutral', group: 'AI', icon: 'route', protocol: false, inspector: DESCRIBED_SECTIONS },
  { kind: 'vectorIndex', label: 'Vector index', phrase: 'a vector index', description: 'Finds stored content by meaning, using embeddings', defaultName: 'Vector Index', tone: 'storage', group: 'AI', icon: 'search', protocol: false, inspector: DESCRIBED_SECTIONS },
  { kind: 'agent', label: 'AI agent', phrase: 'an AI agent', description: 'Uses an AI model to decide which steps and tools to use', defaultName: 'AI Agent', tone: 'compute', group: 'AI', icon: 'bot', protocol: false, inspector: DESCRIBED_SECTIONS },
  { kind: 'toolServer', label: 'Tool server', phrase: 'a tool server', description: 'Offers tools to AI agents, for example over MCP', defaultName: 'Tool Server', tone: 'compute', group: 'AI', icon: 'wrench', protocol: false, inspector: DESCRIBED_SECTIONS },
  { kind: 'trafficSource', label: 'Traffic source', phrase: 'a traffic source', description: 'Where requests come from, in a project made with an earlier version', defaultName: 'Traffic Source', tone: 'neutral', group: 'Other', icon: 'activity', protocol: true, inspector: ['general', 'pages', 'identity', 'danger'] },
  { kind: 'external', label: 'External API', phrase: 'an external dependency', description: 'A service someone else runs, such as a payment provider', defaultName: 'External API', tone: 'neutral', group: 'Other', icon: 'globe', protocol: true, inspector: PROTOCOL_SECTIONS },
  { kind: 'custom', label: 'Custom component', phrase: 'a custom component', description: 'Anything else: name it and pick an icon', defaultName: 'Component', tone: 'neutral', group: 'Other', icon: 'box', protocol: false, inspector: ['general', 'custom', 'requirements', 'pages', 'identity', 'danger'] },
]

/**
 * The kinds people can add. A traffic source belonged to a simulation that earlier versions had, so
 * an old project can still show one, and nothing offers it any more.
 */
export const ADDABLE_KINDS: readonly KindDefinition[] = KIND_DEFINITIONS.filter(k => k.kind !== 'trafficSource')

/** The kinds a list shows first; the rest follow under "More types". */
export const COMMON_KINDS: readonly NodeKind[] = ['webApp', 'service', 'database', 'broker', 'cache', 'external']

export const KIND_DEFINITION = Object.fromEntries(KIND_DEFINITIONS.map(k => [k.kind, k])) as Record<NodeKind, KindDefinition>

const byKind = <T>(pick: (definition: KindDefinition) => T) =>
  Object.fromEntries(KIND_DEFINITIONS.map(k => [k.kind, pick(k)])) as Record<NodeKind, T>

export const KIND_LABEL = byKind(k => k.label)
export const KIND_DESCRIPTION = byKind(k => k.description)
export const KIND_TONE = byKind(k => k.tone)
export const KIND_PHRASE = byKind(k => k.phrase)
export const KIND_DEFAULT_NAME = byKind(k => k.defaultName)

/** The parts of an AI system. */
export type AiKind = 'modelProvider' | 'modelGateway' | 'vectorIndex' | 'agent' | 'toolServer'

export function isAiKind(kind: NodeKind): kind is AiKind {
  return KIND_DEFINITION[kind].group === 'AI'
}

/** Kinds that connect to others only by "uses". */
export type DescribedKind = 'webApp' | 'mobileApp' | 'function' | 'identityProvider' | 'objectStorage' | 'cdn' | AiKind | 'custom'

export function isDescribedKind(kind: NodeKind): kind is DescribedKind {
  return !KIND_DEFINITION[kind].protocol
}

/** The color a component of each tone gets when it has none of its own. */
export const TONE_COLOR: Record<KindTone, ColorToken> = { compute: 'green', messaging: 'amber', storage: 'blue', neutral: 'slate' }

export const CUSTOM_ICONS: ReadonlyArray<{ value: CustomIcon, label: string }> = [
  { value: 'box', label: 'Box' },
  { value: 'cpu', label: 'Processor' },
  { value: 'database', label: 'Data store' },
  { value: 'file', label: 'File' },
  { value: 'globe', label: 'Globe' },
  { value: 'lock', label: 'Lock' },
  { value: 'search', label: 'Search' },
  { value: 'user', label: 'Person' },
  { value: 'bell', label: 'Bell' },
  { value: 'chart', label: 'Chart' },
]
