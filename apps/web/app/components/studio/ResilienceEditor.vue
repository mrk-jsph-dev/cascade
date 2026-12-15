<script setup lang="ts">
import type { Node, Resilience } from '@cascade/model'
import { computed } from 'vue'
import { useStudioContext } from '~/composables/useStudio'
import { updateNode } from '~/studio/commands'
import { isServiceLike, type ServiceLike } from '~/studio/documentEdits'

/** Timeout, retry and circuit-breaker policy for the outbound calls of a service or worker. */
const props = defineProps<{ node: ServiceLike }>()
const studio = useStudioContext()
const policy = computed(() => props.node.spec.resilience)
const disabled = computed(() => !studio.editable.value)

function patch(label: string, key: string, update: (resilience: Resilience) => Resilience): void {
  studio.execute(updateNode(props.node.id, label, n => (isServiceLike(n) ? { ...n, spec: { ...n.spec, resilience: update(n.spec.resilience) } } as Node : n), key))
}
</script>

<template>
  <div class="grid gap-4">
    <InspectorSection title="Timeout">
      <NumberField
        label="Outbound call timeout"
        unit="ms"
        :value="policy.timeoutMs"
        :min="1"
        :max="600000"
        :step="100"
        :disabled="disabled"
        help="How long each outbound call waits for a response. A connection can set its own timeout instead."
        @commit="v => patch('Change timeout', 'timeout', r => ({ ...r, timeoutMs: v }))"
      />
    </InspectorSection>
    <InspectorSection title="Retry">
      <SwitchField
        label="Retry failed calls"
        :value="policy.retry.enabled"
        :disabled="disabled"
        @commit="v => patch(v ? 'Enable retries' : 'Disable retries', 'retry.enabled', r => ({ ...r, retry: { ...r.retry, enabled: v } }))"
      />
      <template v-if="policy.retry.enabled">
        <NumberField
          label="Max attempts"
          :value="policy.retry.maxAttempts"
          :min="1"
          :max="10"
          :disabled="disabled"
          help="Total tries including the first one. More than 5 amplifies load during outages."
          @commit="v => patch('Change max attempts', 'retry.maxAttempts', r => ({ ...r, retry: { ...r.retry, maxAttempts: v } }))"
        />
        <SelectField
          label="Backoff strategy"
          :value="policy.retry.backoff"
          :options="[{ value: 'exponential', label: 'Exponential' }, { value: 'fixed', label: 'Fixed' }]"
          :disabled="disabled"
          @commit="v => patch('Change backoff', 'retry.backoff', r => ({ ...r, retry: { ...r.retry, backoff: v as 'fixed' | 'exponential' } }))"
        />
        <NumberField
          label="Initial delay"
          unit="ms"
          :value="policy.retry.initialMs"
          :max="3600000"
          :step="50"
          :disabled="disabled"
          @commit="v => patch('Change initial delay', 'retry.initialMs', r => ({ ...r, retry: { ...r.retry, initialMs: v } }))"
        />
        <NumberField
          label="Max delay"
          unit="ms"
          :value="policy.retry.maxMs"
          :max="3600000"
          :step="100"
          :disabled="disabled"
          @commit="v => patch('Change max delay', 'retry.maxMs', r => ({ ...r, retry: { ...r.retry, maxMs: v } }))"
        />
        <SwitchField
          label="Jitter"
          :value="policy.retry.jitter"
          :disabled="disabled"
          help="Randomizes each delay so clients that failed together do not retry together."
          @commit="v => patch('Change jitter', 'retry.jitter', r => ({ ...r, retry: { ...r.retry, jitter: v } }))"
        />
      </template>
    </InspectorSection>
    <InspectorSection title="Circuit breaker">
      <SwitchField
        label="Circuit breaker"
        :value="policy.circuitBreaker.enabled"
        :disabled="disabled"
        help="Stops calling a dependency that keeps failing, then probes it again after the break."
        @commit="v => patch(v ? 'Enable circuit breaker' : 'Disable circuit breaker', 'cb.enabled', r => ({ ...r, circuitBreaker: { ...r.circuitBreaker, enabled: v } }))"
      />
      <template v-if="policy.circuitBreaker.enabled">
        <PercentField
          label="Failure ratio to open"
          :value="policy.circuitBreaker.failureRatio"
          :disabled="disabled"
          @commit="v => patch('Change failure ratio', 'cb.ratio', r => ({ ...r, circuitBreaker: { ...r.circuitBreaker, failureRatio: v } }))"
        />
        <NumberField
          label="Minimum calls in window"
          :value="policy.circuitBreaker.minThroughput"
          :min="1"
          :max="10000"
          :disabled="disabled"
          @commit="v => patch('Change minimum calls', 'cb.min', r => ({ ...r, circuitBreaker: { ...r.circuitBreaker, minThroughput: v } }))"
        />
        <NumberField
          label="Sampling window"
          unit="ms"
          :value="policy.circuitBreaker.windowMs"
          :min="100"
          :max="3600000"
          :step="100"
          :disabled="disabled"
          @commit="v => patch('Change sampling window', 'cb.window', r => ({ ...r, circuitBreaker: { ...r.circuitBreaker, windowMs: v } }))"
        />
        <NumberField
          label="Break duration"
          unit="ms"
          :value="policy.circuitBreaker.breakMs"
          :min="100"
          :max="3600000"
          :step="100"
          :disabled="disabled"
          @commit="v => patch('Change break duration', 'cb.break', r => ({ ...r, circuitBreaker: { ...r.circuitBreaker, breakMs: v } }))"
        />
      </template>
    </InspectorSection>
  </div>
</template>
