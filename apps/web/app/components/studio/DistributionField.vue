<script setup lang="ts">
import type { Distribution } from '@cascade/model'
import { computed } from 'vue'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'

/**
 * Edits a latency distribution. Values are stored as integer microseconds and edited in
 * milliseconds, in 0.1 ms steps or typed to the microsecond. Changing the type keeps the typical latency: a fixed value becomes
 * the median of a log-normal and the midpoint of a uniform range.
 */
const props = defineProps<{ isDefault?: boolean, label: string, value: Distribution, disabled?: boolean, help?: string }>()
const emit = defineEmits<{ commit: [value: Distribution] }>()

const MAX_US = 3_600_000_000
const MAX_MS = MAX_US / 1000
const toMs = (us: number) => us / 1000
const toUs = (ms: number) => Math.min(MAX_US, Math.max(0, Math.round(ms * 1000)))

const typical = computed(() => {
  const d = props.value
  return d.type === 'fixed' ? d.valueUs : d.type === 'uniform' ? Math.round((d.minUs + d.maxUs) / 2) : d.p50Us
})

const type = computed({
  get: () => props.value.type,
  set: (next: Distribution['type']) => {
    const t = typical.value
    if (next === 'fixed') emit('commit', { type: 'fixed', valueUs: t })
    else if (next === 'uniform') emit('commit', { type: 'uniform', minUs: Math.round(t / 2), maxUs: Math.min(MAX_US, t * 2) })
    else emit('commit', { type: 'lognormal', p50Us: Math.max(1, t), p99Us: Math.min(MAX_US, Math.max(1, t) * 5) })
  },
})

function field(key: string, update: (ms: number) => Distribution) {
  return computed({
    get: () => toMs((props.value as unknown as Record<string, number>)[key] ?? 0),
    set: (ms: number) => emit('commit', update(ms)),
  })
}

const fixedValue = field('valueUs', ms => ({ type: 'fixed', valueUs: toUs(ms) }))
const min = field('minUs', ms => ({ ...(props.value as Extract<Distribution, { type: 'uniform' }>), minUs: toUs(ms) }))
const max = field('maxUs', ms => ({ ...(props.value as Extract<Distribution, { type: 'uniform' }>), maxUs: toUs(ms) }))
const p50 = field('p50Us', ms => ({ ...(props.value as Extract<Distribution, { type: 'lognormal' }>), p50Us: toUs(ms) }))
const p99 = field('p99Us', ms => ({ ...(props.value as Extract<Distribution, { type: 'lognormal' }>), p99Us: toUs(ms) }))
</script>

<template>
  <fieldset
    class="grid gap-1"
    :disabled="props.disabled"
  >
    <legend class="sr-only">
      {{ props.label }}
    </legend>
    <FieldRow
      :label="props.label"
      :is-default="props.isDefault"
      :help="props.help"
    >
      <template #default="{ id, describedBy }">
        <Select
          v-model="type"
          :disabled="props.disabled"
        >
          <SelectTrigger
            :id="id"
            class="w-full"
            :aria-describedby="describedBy"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="fixed">
              Fixed
            </SelectItem>
            <SelectItem value="uniform">
              Uniform range
            </SelectItem>
            <SelectItem value="lognormal">
              Log-normal (p50/p99)
            </SelectItem>
          </SelectContent>
        </Select>
      </template>
    </FieldRow>
    <template v-if="props.value.type === 'fixed'">
      <FieldRow
        :label="`${props.label}: value`"
        unit="ms"
      >
        <template #default="{ id }">
          <NumberStepper
            :id="id"
            v-model="fixedValue"
            :min="0"
            :max="MAX_MS"
            :step="0.1"
          />
        </template>
      </FieldRow>
    </template>
    <template v-else-if="props.value.type === 'uniform'">
      <FieldRow
        :label="`${props.label}: minimum`"
        unit="ms"
      >
        <template #default="{ id }">
          <NumberStepper
            :id="id"
            v-model="min"
            :min="0"
            :max="MAX_MS"
            :step="0.1"
          />
        </template>
      </FieldRow>
      <FieldRow
        :label="`${props.label}: maximum`"
        unit="ms"
      >
        <template #default="{ id }">
          <NumberStepper
            :id="id"
            v-model="max"
            :min="0"
            :max="MAX_MS"
            :step="0.1"
          />
        </template>
      </FieldRow>
    </template>
    <template v-else>
      <FieldRow
        :label="`${props.label}: median (p50)`"
        unit="ms"
      >
        <template #default="{ id }">
          <NumberStepper
            :id="id"
            v-model="p50"
            :min="0.1"
            :max="MAX_MS"
            :step="0.1"
          />
        </template>
      </FieldRow>
      <FieldRow
        :label="`${props.label}: p99`"
        unit="ms"
      >
        <template #default="{ id }">
          <NumberStepper
            :id="id"
            v-model="p99"
            :min="0.1"
            :max="MAX_MS"
            :step="0.1"
          />
        </template>
      </FieldRow>
    </template>
  </fieldset>
</template>
