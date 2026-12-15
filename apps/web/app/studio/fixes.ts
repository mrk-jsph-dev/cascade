// Maps the fix commands named in validation reports (Cascade.Validation FixCommands) to editor
// commands. Arguments arrive as strings; anything malformed yields null and the fix is not offered.
import type { ConsumeEdge, Node, PublishStep } from '@cascade/model'
import {
  addMessageHandler, addScenarioTraffic, updateChannel, updateEdge, updateNode, updateOperation, type Command,
} from './commands'
import { isServiceLike } from './documentEdits'
import { RECOMMENDED_RETRY } from './nodeDefaults'

export interface IssueFix {
  label: string
  command: string
  arguments: Record<string, string>
}

function integer(value: string | undefined): number | null {
  if (value === undefined || !/^\d+$/.test(value)) return null
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) ? parsed : null
}

function bool(value: string | undefined): boolean | null {
  return value === 'true' ? true : value === 'false' ? false : null
}

function updateResilience(nodeId: string, label: string, update: (node: Extract<Node, { kind: 'service' | 'worker' }>) => Node): Command {
  return updateNode(nodeId, label, node => (isServiceLike(node) ? update(node) : node))
}

export function commandForFix(fix: IssueFix): Command | null {
  const a = fix.arguments
  switch (fix.command) {
    case 'setPublishDelivery': {
      const index = integer(a.stepIndex)
      const delivery = a.delivery
      if (!a.nodeId || !a.operationId || index === null || (delivery !== 'direct' && delivery !== 'transactional-outbox')) return null
      return updateOperation(a.nodeId, a.operationId, fix.label, op => ({
        ...op,
        steps: op.steps.map((step, i) => (i === index && step.type === 'publish' ? { ...step, delivery } satisfies PublishStep : step)),
      }))
    }
    case 'setConsumeIdempotency': {
      const idempotency = a.idempotency
      if (!a.edgeId || (idempotency !== 'none' && idempotency !== 'inbox')) return null
      return updateEdge(a.edgeId, fix.label, edge => (edge.kind === 'consume' ? { ...edge, spec: { idempotency } } satisfies ConsumeEdge : edge))
    }
    case 'setChannelDeadLetter': {
      const deadLetter = bool(a.deadLetter)
      if (!a.nodeId || !a.channelId || deadLetter === null) return null
      return updateChannel(a.nodeId, a.channelId, fix.label, channel => ({ ...channel, deadLetter }))
    }
    case 'applyRecommendedRetry':
      if (!a.nodeId) return null
      return updateResilience(a.nodeId, fix.label, node => ({ ...node, spec: { ...node.spec, resilience: { ...node.spec.resilience, retry: { ...RECOMMENDED_RETRY } } } }) as Node)
    case 'setEdgeTimeout': {
      const timeoutMs = integer(a.timeoutMs)
      if (!a.edgeId || timeoutMs === null || timeoutMs < 1) return null
      return updateEdge(a.edgeId, fix.label, edge => (edge.kind === 'http' ? { ...edge, spec: { timeoutMs } } : edge))
    }
    case 'setRetryEnabled': {
      const enabled = bool(a.enabled)
      if (!a.nodeId || enabled === null) return null
      return updateResilience(a.nodeId, fix.label, node => ({ ...node, spec: { ...node.spec, resilience: { ...node.spec.resilience, retry: { ...node.spec.resilience.retry, enabled } } } }) as Node)
    }
    case 'setCircuitBreakerEnabled': {
      const enabled = bool(a.enabled)
      if (!a.nodeId || enabled === null) return null
      return updateResilience(a.nodeId, fix.label, node => ({ ...node, spec: { ...node.spec, resilience: { ...node.spec.resilience, circuitBreaker: { ...node.spec.resilience.circuitBreaker, enabled } } } }) as Node)
    }
    case 'setReplicas': {
      const replicas = integer(a.replicas)
      if (!a.nodeId || replicas === null) return null
      return updateResilience(a.nodeId, fix.label, node => ({ ...node, spec: { ...node.spec, replicas } }) as Node)
    }
    case 'setQueueCapacity': {
      const queueCapacity = integer(a.queueCapacity)
      if (!a.nodeId || queueCapacity === null) return null
      return updateNode(a.nodeId, fix.label, node => (node.kind === 'service' ? { ...node, spec: { ...node.spec, queueCapacity } } : node))
    }
    case 'setChannelCapacity': {
      const capacity = integer(a.capacity)
      if (!a.nodeId || !a.channelId || capacity === null) return null
      return updateChannel(a.nodeId, a.channelId, fix.label, channel => ({ ...channel, capacity }))
    }
    case 'setCacheTtl': {
      const ttlMs = integer(a.ttlMs)
      if (!a.nodeId || ttlMs === null) return null
      return updateNode(a.nodeId, fix.label, node => (node.kind === 'cache' ? { ...node, spec: { ...node.spec, ttlMs } } : node))
    }
    case 'addMessageHandler':
      return a.edgeId ? addMessageHandler(a.edgeId).command : null
    case 'addScenarioTraffic':
      return a.scenarioId ? addScenarioTraffic(a.scenarioId) : null
    default:
      return null
  }
}
