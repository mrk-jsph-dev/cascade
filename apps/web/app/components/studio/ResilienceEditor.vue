<script setup lang="ts">
import type { Node, Resilience } from '@cascade/model'
import { computed } from 'vue'
import { useStudioContext } from '~/composables/useStudio'
import { updateNode } from '~/studio/commands'
import { isDefault } from '~/studio/defaultValues'
import { isServiceLike, type ServiceLike } from '~/studio/documentEdits'
import { FIELD_HELP } from '~/studio/fieldHelp'

/**
 * Timeout, retry and circuit-breaker policy for the outbound calls of a service or worker. The
 * switches and choices stay visible; the numbers behind them sit in collapsed Advanced groups.
 */
const props = defineProps<{ node: ServiceLike }>()
const studio = useStudioContext()
const policy = computed(() => props.node.spec.resilience)
const disabled = computed(() => !studio.editable.value)
const atDefault = (path: string): boolean => isDefault(props.node, `spec.resilience.${path}`)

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
        :help="FIELD_HELP['spec.resilience.timeoutMs']"
        :is-default="atDefault('timeoutMs')"
        :min="1"
        :max="600000"
        :step="100"
        :disabled="disabled"
        @commit="v => patch('Change timeout', 'timeout', r => ({ ...r, timeoutMs: v }))"
      />
    </InspectorSection>
    <InspectorSection title="Retry">
      <SwitchField
        label="Retry failed calls"
        :value="policy.retry.enabled"
        :help="FIELD_HELP['spec.resilience.retry.enabled']"
        :is-default="atDefault('retry.enabled')"
        :disabled="disabled"
        @commit="v => patch(v ? 'Enable retries' : 'Disable retries', 'retry.enabled', r => ({ ...r, retry: { ...r.retry, enabled: v } }))"
      />
      <template v-if="policy.retry.enabled">
        <SelectField
          label="Backoff strategy"
          :value="policy.retry.backoff"
          :help="FIELD_HELP['spec.resilience.retry.backoff']"
          :is-default="atDefault('retry.backoff')"
          :options="[{ value: 'exponential', label: 'Exponential' }, { value: 'fixed', label: 'Fixed' }]"
          :disabled="disabled"
          @commit="v => patch('Change backoff', 'retry.backoff', r => ({ ...r, retry: { ...r.retry, backoff: v as 'fixed' | 'exponential' } }))"
        />
        <SwitchField
          label="Jitter"
          :value="policy.retry.jitter"
          :help="FIELD_HELP['spec.resilience.retry.jitter']"
          :is-default="atDefault('retry.jitter')"
          :disabled="disabled"
          @commit="v => patch('Change jitter', 'retry.jitter', r => ({ ...r, retry: { ...r.retry, jitter: v } }))"
        />
        <AdvancedGroup
          id="retry"
          title="Advanced: retry timing"
        >
          <NumberField
            label="Max attempts"
            :value="policy.retry.maxAttempts"
            :help="FIELD_HELP['spec.resilience.retry.maxAttempts']"
            :is-default="atDefault('retry.maxAttempts')"
            :min="1"
            :max="10"
            :disabled="disabled"
            @commit="v => patch('Change max attempts', 'retry.maxAttempts', r => ({ ...r, retry: { ...r.retry, maxAttempts: v } }))"
          />
          <NumberField
            label="Initial delay"
            unit="ms"
            :value="policy.retry.initialMs"
            :help="FIELD_HELP['spec.resilience.retry.initialMs']"
            :is-default="atDefault('retry.initialMs')"
            :max="3600000"
            :step="50"
            :disabled="disabled"
            @commit="v => patch('Change initial delay', 'retry.initialMs', r => ({ ...r, retry: { ...r.retry, initialMs: v } }))"
          />
          <NumberField
            label="Max delay"
            unit="ms"
            :value="policy.retry.maxMs"
            :help="FIELD_HELP['spec.resilience.retry.maxMs']"
            :is-default="atDefault('retry.maxMs')"
            :max="3600000"
            :step="100"
            :disabled="disabled"
            @commit="v => patch('Change max delay', 'retry.maxMs', r => ({ ...r, retry: { ...r.retry, maxMs: v } }))"
          />
        </AdvancedGroup>
      </template>
    </InspectorSection>
    <InspectorSection title="Circuit breaker">
      <SwitchField
        label="Circuit breaker"
        :value="policy.circuitBreaker.enabled"
        :help="FIELD_HELP['spec.resilience.circuitBreaker.enabled']"
        :is-default="atDefault('circuitBreaker.enabled')"
        :disabled="disabled"
        @commit="v => patch(v ? 'Enable circuit breaker' : 'Disable circuit breaker', 'cb.enabled', r => ({ ...r, circuitBreaker: { ...r.circuitBreaker, enabled: v } }))"
      />
      <template v-if="policy.circuitBreaker.enabled">
        <AdvancedGroup
          id="breaker"
          title="Advanced: circuit breaker thresholds"
        >
          <PercentField
            label="Failure ratio to open"
            :value="policy.circuitBreaker.failureRatio"
            :help="FIELD_HELP['spec.resilience.circuitBreaker.failureRatio']"
            :is-default="atDefault('circuitBreaker.failureRatio')"
            :disabled="disabled"
            @commit="v => patch('Change failure ratio', 'cb.ratio', r => ({ ...r, circuitBreaker: { ...r.circuitBreaker, failureRatio: v } }))"
          />
          <NumberField
            label="Minimum calls in window"
            :value="policy.circuitBreaker.minThroughput"
            :help="FIELD_HELP['spec.resilience.circuitBreaker.minThroughput']"
            :is-default="atDefault('circuitBreaker.minThroughput')"
            :min="1"
            :max="10000"
            :disabled="disabled"
            @commit="v => patch('Change minimum calls', 'cb.min', r => ({ ...r, circuitBreaker: { ...r.circuitBreaker, minThroughput: v } }))"
          />
          <NumberField
            label="Sampling window"
            unit="ms"
            :value="policy.circuitBreaker.windowMs"
            :help="FIELD_HELP['spec.resilience.circuitBreaker.windowMs']"
            :is-default="atDefault('circuitBreaker.windowMs')"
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
            :help="FIELD_HELP['spec.resilience.circuitBreaker.breakMs']"
            :is-default="atDefault('circuitBreaker.breakMs')"
            :min="100"
            :max="3600000"
            :step="100"
            :disabled="disabled"
            @commit="v => patch('Change break duration', 'cb.break', r => ({ ...r, circuitBreaker: { ...r.circuitBreaker, breakMs: v } }))"
          />
        </AdvancedGroup>
      </template>
    </InspectorSection>
  </div>
</template>
