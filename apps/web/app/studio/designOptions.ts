// What the design panels offer: which engineering patterns fit which components, and the ways an
// application can organize its code. Only panels that load on demand need these, so they are kept
// apart from the labels the canvas always loads.
import type { ApplicationOrganization, CascadeDocument, EngineeringPattern, Node } from '@cascade/model'
import { isAiKind } from './kindCatalog'

type Kind = Node['kind']
const CALLERS: readonly Kind[] = ['gateway', 'service', 'worker', 'function', 'webApp', 'mobileApp', 'modelGateway', 'agent', 'toolServer']
const CODE: readonly Kind[] = ['service', 'worker', 'function']

/**
 * The component kinds each pattern describes, so a component's Requirements list offers only
 * patterns that make sense for it. Resilience patterns belong to components that call others;
 * consumer and data patterns to code that handles messages or owns data; rate limiting to what
 * receives traffic; a dead-letter queue to brokers and their consumers. Custom components may be
 * anything, and the system scope covers the whole design, so both offer every pattern.
 */
const PATTERN_KINDS: Record<EngineeringPattern, readonly Kind[]> = {
  'timeout': CALLERS,
  'retry': CALLERS,
  'circuit-breaker': CALLERS,
  'bulkhead': ['gateway', 'service', 'worker', 'function'],
  'dead-letter-queue': ['broker', ...CODE],
  'idempotent-consumer': CODE,
  'transactional-outbox': CODE,
  'saga': CODE,
  'rate-limiting': ['gateway', 'service', 'function', 'cdn', 'modelGateway', 'toolServer'],
  'cache-aside': CODE,
  'cqrs': ['service', 'worker'],
  'event-sourcing': ['service', 'worker'],
  'guardrails': ['modelProvider', 'modelGateway', 'agent', ...CODE],
  'human-approval': ['agent', 'toolServer', ...CODE],
  'least-privilege-tools': ['agent', 'toolServer'],
  'model-fallback': ['modelGateway', 'agent', ...CODE],
  'token-budget': ['modelGateway', 'agent', ...CODE],
  'evaluation-suite': ['agent', ...CODE],
  'retrieval-augmented-generation': ['agent', ...CODE],
}

/** Patterns for systems that use AI models. */
export const AI_PATTERNS: ReadonlySet<EngineeringPattern> = new Set([
  'guardrails', 'human-approval', 'least-privilege-tools', 'model-fallback', 'token-budget', 'evaluation-suite', 'retrieval-augmented-generation',
])

/** Whether a pattern applies to a component kind; undefined (the system scope) and custom components take every pattern. */
export function patternApplies(pattern: EngineeringPattern, kind: Kind | undefined): boolean {
  return kind === undefined || kind === 'custom' || PATTERN_KINDS[pattern].includes(kind)
}

/**
 * Whether the Requirements list offers a pattern for a component kind (or the system scope) in this
 * design. The AI patterns are offered only once the design has an AI component, so designs without
 * one keep a short list.
 */
export function patternOffered(pattern: EngineeringPattern, kind: Kind | undefined, doc: CascadeDocument): boolean {
  return patternApplies(pattern, kind) && (!AI_PATTERNS.has(pattern) || doc.nodes.some(n => isAiKind(n.kind)))
}

export const ORGANIZATIONS: ReadonlyArray<{ value: ApplicationOrganization, label: string, description: string }> = [
  { value: 'vertical-slice', label: 'Vertical Slice', description: 'Group implementation by feature and keep infrastructure concerns explicit.' },
  { value: 'layered', label: 'Layered', description: 'Separate presentation, application and data access; each layer depends only on the one below it.' },
  { value: 'clean', label: 'Clean Architecture', description: 'Keep the domain at the center. Outer layers depend inward, and infrastructure implements interfaces the core defines.' },
  { value: 'hexagonal', label: 'Hexagonal (ports and adapters)', description: 'Isolate core logic behind ports. Adapters connect it to HTTP, messaging and storage.' },
  { value: 'modular', label: 'Modular', description: 'Split the application into modules with explicit public contracts and no shared internals.' },
]

export const ORGANIZATION_LABEL = Object.fromEntries(ORGANIZATIONS.map(o => [o.value, o.label])) as Record<ApplicationOrganization, string>
