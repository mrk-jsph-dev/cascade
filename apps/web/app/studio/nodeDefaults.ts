// Initial settings for components added in the studio. Every default satisfies the schema and the
// practice rules (replicas ≥ 2, exponential retries with jitter, circuit breakers, dead-letter
// queues, bounded queues), so a new architecture starts without warnings it did not cause.
import type {
  Channel, CircuitBreakerPolicy, Distribution, Edge, EdgeKind, Node, NodeKind, Resilience, RetryPolicy,
} from '@cascade/model'
import { KIND_DEFAULT_NAME } from './kindCatalog'

export const RECOMMENDED_RETRY: RetryPolicy = { enabled: true, maxAttempts: 3, backoff: 'exponential', initialMs: 100, maxMs: 2000, jitter: true }
export const DEFAULT_CIRCUIT_BREAKER: CircuitBreakerPolicy = { enabled: true, failureRatio: 0.5, minThroughput: 20, windowMs: 10_000, breakMs: 30_000 }
export const DEFAULT_RESILIENCE: Resilience = { timeoutMs: 2000, retry: RECOMMENDED_RETRY, circuitBreaker: DEFAULT_CIRCUIT_BREAKER }

/** Rate limit a gateway gets when its rate limit is switched on. */
export const DEFAULT_RATE_LIMIT = { permitsPerSecond: 500, burst: 100 } as const

/** Timeout given to a gateway route when it is created; gateways have no resilience policy of their own. */
export const DEFAULT_ROUTE_TIMEOUT_MS = 3000

const lognormal = (p50Us: number, p99Us: number): Distribution => ({ type: 'lognormal', p50Us, p99Us })

/** Default display name of each kind, also used as the base of derived names and slugs. */
export const DEFAULT_NODE_NAME: Record<NodeKind, string> = KIND_DEFAULT_NAME

export function defaultChannel(id: string, name: string): Channel {
  return { id, name, type: 'topic', capacity: 10_000, overflow: 'reject', maxDeliveries: 5, deadLetter: true }
}

/** Environment variable name derived from a slug: payment-provider → PAYMENT_PROVIDER_BASE_URL. */
export function baseUrlEnvVar(slug: string): string {
  return `${slug.replaceAll('-', '_').toUpperCase()}_BASE_URL`
}

export interface NewNodeIdentity {
  id: string
  name: string
  slug: string
  /** Id of the first channel, for brokers. */
  channelId: string
}

/** Creates a node of `kind` with its properties in schema order. */
export function createNode(kind: NodeKind, identity: NewNodeIdentity): Node {
  const { id, name, slug } = identity
  switch (kind) {
    case 'trafficSource':
      return { kind, id, name, slug, spec: {}, sim: {} }
    case 'gateway':
      return { kind, id, name, slug, spec: {}, sim: { latency: lognormal(500, 3000) } }
    case 'service':
      return {
        kind, id, name, slug,
        spec: { replicas: 2, concurrency: 16, queueCapacity: 200, operations: [], resilience: structuredClone(DEFAULT_RESILIENCE) },
        sim: { processingTime: lognormal(8000, 60_000), errorProbability: 0.005 },
      }
    case 'worker':
      return {
        kind, id, name, slug,
        spec: { replicas: 2, concurrency: 8, operations: [], resilience: structuredClone(DEFAULT_RESILIENCE) },
        sim: { processingTime: lognormal(8000, 60_000), errorProbability: 0.005 },
      }
    case 'broker':
      return {
        kind, id, name, slug,
        spec: { delivery: 'at-least-once', ordering: 'none', channels: [defaultChannel(identity.channelId, 'events')] },
        sim: { deliveryLatency: lognormal(2000, 15_000) },
      }
    case 'database':
      return {
        kind, id, name, slug,
        spec: { family: 'postgresql', poolSize: 20 },
        sim: { readLatency: lognormal(1500, 12_000), writeLatency: lognormal(3000, 25_000) },
      }
    case 'cache':
      return {
        kind, id, name, slug,
        spec: { family: 'redis-compatible', ttlMs: 300_000 },
        sim: { latency: { type: 'uniform', minUs: 200, maxUs: 900 }, hitProbability: 0.85 },
      }
    case 'external':
      return {
        kind, id, name, slug,
        spec: { baseUrlEnvVar: baseUrlEnvVar(slug) },
        sim: { latency: lognormal(120_000, 900_000), errorProbability: 0.02 },
      }
    case 'custom':
      return { kind, id, name, slug, spec: { icon: 'box' }, sim: {} }
    case 'webApp':
    case 'mobileApp':
    case 'function':
    case 'identityProvider':
    case 'objectStorage':
    case 'cdn':
    case 'modelProvider':
    case 'modelGateway':
    case 'vectorIndex':
    case 'agent':
    case 'toolServer':
      return { kind, id, name, slug, spec: {}, sim: {} }
  }
}

export interface NewEdgeEnds {
  id: string
  source: Node
  target: Node
  /** Broker channel for publish (target side) and consume (source side) edges. */
  channelId?: string
}

/** A draft connection: no protocol, no simulation parameters, and optionally the user's stated intent. */
export function createDraftEdge(ends: Omit<NewEdgeEnds, 'channelId'>, intent?: string): Edge {
  return { kind: 'draft', id: ends.id, source: { nodeId: ends.source.id }, target: { nodeId: ends.target.id }, spec: intent ? { intent } : {} }
}

/** A described relationship with a component Cascade does not simulate. */
export function createUsesEdge(ends: Omit<NewEdgeEnds, 'channelId'>, description?: string): Edge {
  return { kind: 'uses', id: ends.id, source: { nodeId: ends.source.id }, target: { nodeId: ends.target.id }, spec: description ? { description } : {} }
}

/** Creates an edge of `kind` between two nodes with default settings, properties in schema order. */
export function createEdge(kind: EdgeKind | 'uses', ends: NewEdgeEnds): Edge {
  const { id, source, target, channelId } = ends
  switch (kind) {
    case 'uses':
      return createUsesEdge(ends)
    case 'http':
      return {
        kind, id,
        source: { nodeId: source.id },
        target: { nodeId: target.id },
        spec: source.kind === 'gateway' ? { timeoutMs: DEFAULT_ROUTE_TIMEOUT_MS } : {},
        sim: { networkLatency: { type: 'uniform', minUs: 300, maxUs: 1200 } },
      }
    case 'publish':
      return { kind, id, source: { nodeId: source.id }, target: { nodeId: target.id, channelId: channelId! }, spec: {}, sim: {} }
    case 'consume':
      return { kind, id, source: { nodeId: source.id, channelId: channelId! }, target: { nodeId: target.id }, spec: { idempotency: 'inbox' }, sim: {} }
    case 'persistence':
      return { kind, id, source: { nodeId: source.id }, target: { nodeId: target.id }, spec: {}, sim: {} }
    case 'cache':
      return { kind, id, source: { nodeId: source.id }, target: { nodeId: target.id }, spec: {}, sim: {} }
  }
}
