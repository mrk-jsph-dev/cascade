// Run-time status of a component in one second of a run, derived only from that second's metric
// row (and the breaker states of its outgoing connections). Thresholds are presentation choices,
// not engine semantics; the underlying numbers are shown alongside.
import type { StatusKind } from '~/components/common/StatusBadge.vue'
import { NodeField, type RunBuffer } from './runBuffer'

export interface NodeRunStatus {
  kind: StatusKind
  label: string
}

/** Share of failed work above which a component is shown as failing. */
export const FAILING_ERROR_RATIO = 0.2
/** Utilization above which a component is shown as saturated. */
export const SATURATED_UTILIZATION = 0.9

export function nodeRunStatus(buffer: RunBuffer, second: number, node: number, breakerOpen: boolean, faulted: boolean): NodeRunStatus {
  if (second < 0 || second >= buffer.secondsReceived) return { kind: 'neutral', label: 'Waiting' }
  const flags = buffer.node(second, node, NodeField.Flags)
  if ((flags & 1) === 0) return { kind: 'failed', label: 'Down' }
  const arrivals = buffer.node(second, node, NodeField.Arrivals)
  const errors = buffer.node(second, node, NodeField.Errors)
  const handled = Math.max(arrivals, errors + buffer.node(second, node, NodeField.Completions))
  const errorRatio = handled === 0 ? 0 : errors / handled
  const capacity = buffer.node(second, node, NodeField.Capacity)
  const utilization = capacity === 0 ? 0 : buffer.node(second, node, NodeField.BusyAverageMilli) / 1000 / capacity
  if (errorRatio >= FAILING_ERROR_RATIO) return { kind: 'failed', label: 'Failing' }
  if (breakerOpen) return { kind: 'degraded', label: 'Breaker open' }
  if (utilization >= SATURATED_UTILIZATION) return { kind: 'degraded', label: 'Saturated' }
  if (errors > 0 || faulted || (flags & 2) !== 0) return { kind: 'degraded', label: 'Degraded' }
  if (arrivals === 0 && buffer.node(second, node, NodeField.InFlight) === 0) return { kind: 'neutral', label: 'Idle' }
  return { kind: 'healthy', label: 'Healthy' }
}
