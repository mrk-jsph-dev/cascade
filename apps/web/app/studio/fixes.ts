// Maps the fix commands named in validation reports (Cascade.Validation FixCommands) to editor
// commands. Arguments arrive as strings; anything malformed yields null and the fix is not offered.
import type { ConsumeEdge, PublishStep } from '@cascade/model'
import {
  addMessageHandler, updateChannel, updateEdge, updateOperation, type Command,
} from './commands'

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
    case 'addMessageHandler':
      return a.edgeId ? addMessageHandler(a.edgeId).command : null
    default:
      return null
  }
}
