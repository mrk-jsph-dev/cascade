// Display names and short explanations for the semantic design vocabulary (schema v2 `design`).
import type {
  ApplicationOrganization, CapabilityGroup, CascadeDocument, DesignScope, EngineeringPattern, QualityAttribute, QualityTarget,
} from '@cascade/model'

export const QUALITY_ATTRIBUTES: ReadonlyArray<{ value: QualityAttribute, label: string, hint: string }> = [
  { value: 'performance-scaling', label: 'Scalability', hint: 'Load, latency and capacity' },
  { value: 'reliability', label: 'Reliability', hint: 'Timeouts, retries and recovery' },
  { value: 'observability', label: 'Observability', hint: 'Logs, metrics and tracing' },
  { value: 'security', label: 'Security', hint: 'Identity, access and secrets' },
  { value: 'data-integrity', label: 'Data consistency', hint: 'Transactions and ordering' },
  { value: 'maintainability-testability', label: 'Maintainability', hint: 'Structure and testing' },
  { value: 'operations-cost', label: 'Operations and cost', hint: 'Running and paying for it' },
]

export const QUALITY_ATTRIBUTE_LABEL = Object.fromEntries(QUALITY_ATTRIBUTES.map(a => [a.value, a.label])) as Record<QualityAttribute, string>

export const CAPABILITY_LABEL: Record<CapabilityGroup, string> = {
  'language-framework': 'Language and framework',
  'api-communication': 'API style',
  'async-messaging': 'Messaging',
  'database': 'Database',
  'cache': 'Cache client',
  'storage': 'Storage',
  'search': 'Search',
  'hosting': 'Hosting',
  'data-access': 'Data access',
  'validation': 'Request validation',
  'authentication': 'Authentication',
  'resilience': 'Resilience',
  'observability': 'Logging and telemetry',
  'testing': 'Testing',
  'api-documentation': 'API documentation',
}

export const PATTERNS: ReadonlyArray<{ value: EngineeringPattern, label: string, attribute: QualityAttribute }> = [
  { value: 'timeout', label: 'Timeout', attribute: 'reliability' },
  { value: 'retry', label: 'Retry', attribute: 'reliability' },
  { value: 'circuit-breaker', label: 'Circuit breaker', attribute: 'reliability' },
  { value: 'bulkhead', label: 'Bulkhead', attribute: 'reliability' },
  { value: 'dead-letter-queue', label: 'Dead-letter queue', attribute: 'reliability' },
  { value: 'idempotent-consumer', label: 'Idempotent consumer', attribute: 'reliability' },
  { value: 'transactional-outbox', label: 'Transactional outbox', attribute: 'reliability' },
  { value: 'saga', label: 'Saga', attribute: 'reliability' },
  { value: 'rate-limiting', label: 'Rate limiting', attribute: 'performance-scaling' },
  { value: 'cache-aside', label: 'Cache-aside', attribute: 'performance-scaling' },
  { value: 'cqrs', label: 'CQRS', attribute: 'performance-scaling' },
  { value: 'event-sourcing', label: 'Event sourcing', attribute: 'data-integrity' },
]

export const PATTERN_LABEL = Object.fromEntries(PATTERNS.map(p => [p.value, p.label])) as Record<EngineeringPattern, string>
export const PATTERN_ATTRIBUTE = Object.fromEntries(PATTERNS.map(p => [p.value, p.attribute])) as Record<EngineeringPattern, QualityAttribute>

export const ORGANIZATIONS: ReadonlyArray<{ value: ApplicationOrganization, label: string, description: string }> = [
  { value: 'vertical-slice', label: 'Vertical Slice', description: 'Group implementation by feature and keep infrastructure concerns explicit.' },
  { value: 'layered', label: 'Layered', description: 'Separate presentation, application and data access; each layer depends only on the one below it.' },
  { value: 'clean', label: 'Clean Architecture', description: 'Keep the domain at the center. Outer layers depend inward, and infrastructure implements interfaces the core defines.' },
  { value: 'hexagonal', label: 'Hexagonal (ports and adapters)', description: 'Isolate core logic behind ports. Adapters connect it to HTTP, messaging and storage.' },
  { value: 'modular', label: 'Modular', description: 'Split the application into modules with explicit public contracts and no shared internals.' },
]

export const ORGANIZATION_LABEL = Object.fromEntries(ORGANIZATIONS.map(o => [o.value, o.label])) as Record<ApplicationOrganization, string>

export const COMPARATOR_LABEL: Record<QualityTarget['comparator'], string> = {
  'at-most': 'at most',
  'at-least': 'at least',
  'equals': 'exactly',
}

const COMPARATOR_SYMBOL: Record<QualityTarget['comparator'], string> = { 'at-most': '≤', 'at-least': '≥', 'equals': '=' }

/** A target as one short phrase, e.g. "p95 latency ≤ 200 ms". */
export function formatTarget(target: QualityTarget): string {
  return `${target.metric} ${COMPARATOR_SYMBOL[target.comparator]} ${target.value} ${target.unit}`
}

/** Name of what a scope refers to: a component, a connection ("A → B"), an application or the system. */
export function scopeName(doc: CascadeDocument, scope: DesignScope): string {
  const name = (id: string) => doc.nodes.find(n => n.id === id)?.name ?? id
  switch (scope.level) {
    case 'system': return 'System'
    case 'component': return name(scope.targetId ?? '')
    case 'application': return doc.design.applications.find(a => a.id === scope.targetId)?.name ?? 'Application'
    case 'connection': {
      const edge = doc.edges.find(e => e.id === scope.targetId)
      return edge ? `${name(edge.source.nodeId)} → ${name(edge.target.nodeId)}` : 'Connection'
    }
  }
}

export function sameScope(a: DesignScope, b: DesignScope): boolean {
  return a.level === b.level && a.targetId === b.targetId
}

/** Canvas element a scope points at, for focusing it. */
export function scopeTarget(scope: DesignScope): { nodeId?: string, edgeId?: string } | undefined {
  if (scope.level === 'component' && scope.targetId) return { nodeId: scope.targetId }
  if (scope.level === 'connection' && scope.targetId) return { edgeId: scope.targetId }
  return undefined
}
