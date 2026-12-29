// Components and connections as the studio adds them. They hold only what the user can see: a new
// part starts with its name, and choices such as its technology stay open until someone makes them.
import type { Channel, Edge, EdgeKind, Node, NodeKind } from '@cascade/model'
import { KIND_DEFAULT_NAME } from './kindCatalog'

/** Default display name of each kind, also used as the base of derived names and slugs. */
export const DEFAULT_NODE_NAME: Record<NodeKind, string> = KIND_DEFAULT_NAME

export function defaultChannel(id: string, name: string): Channel {
  return { id, name, type: 'topic', maxDeliveries: 5, deadLetter: true }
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
    case 'service':
    case 'worker':
      return { kind, id, name, slug, spec: { operations: [] } }
    case 'broker':
      return { kind, id, name, slug, spec: { delivery: 'at-least-once', ordering: 'none', channels: [defaultChannel(identity.channelId, 'events')] } }
    case 'database':
      return { kind, id, name, slug, spec: { family: 'postgresql' } }
    case 'cache':
      return { kind, id, name, slug, spec: { family: 'redis-compatible' } }
    case 'external':
      return { kind, id, name, slug, spec: { baseUrlEnvVar: baseUrlEnvVar(slug) } }
    case 'custom':
      return { kind, id, name, slug, spec: { icon: 'box' } }
    case 'trafficSource':
    case 'gateway':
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
      return { kind, id, name, slug, spec: {} }
  }
}

export interface NewEdgeEnds {
  id: string
  source: Node
  target: Node
  /** Broker channel for publish (target side) and consume (source side) edges. */
  channelId?: string
}

/** A draft connection: no protocol, and optionally the user's stated intent. */
export function createDraftEdge(ends: Omit<NewEdgeEnds, 'channelId'>, intent?: string): Edge {
  return { kind: 'draft', id: ends.id, source: { nodeId: ends.source.id }, target: { nodeId: ends.target.id }, spec: intent ? { intent } : {} }
}

/** A relationship described in the user's words. */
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
      return { kind, id, source: { nodeId: source.id }, target: { nodeId: target.id }, spec: {} }
    case 'publish':
      return { kind, id, source: { nodeId: source.id }, target: { nodeId: target.id, channelId: channelId! }, spec: {} }
    case 'consume':
      return { kind, id, source: { nodeId: source.id, channelId: channelId! }, target: { nodeId: target.id }, spec: { idempotency: 'inbox' } }
    case 'persistence':
      return { kind, id, source: { nodeId: source.id }, target: { nodeId: target.id }, spec: {} }
    case 'cache':
      return { kind, id, source: { nodeId: source.id }, target: { nodeId: target.id }, spec: {} }
  }
}
