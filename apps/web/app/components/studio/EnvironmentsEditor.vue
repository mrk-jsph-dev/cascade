<script setup lang="ts">
import { createId, type DeliveryEnvironment } from '@cascade/model'
import { Plus, Trash2 } from '@lucide/vue'
import { computed, useId } from 'vue'
import DisabledReason from '~/components/common/DisabledReason.vue'
import IconButton from '~/components/common/IconButton.vue'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { MAX_ENVIRONMENTS } from '~/studio/deliveryDraft'
import { APPROVAL_LABEL, ENVIRONMENT_KIND_LABEL } from '~/studio/deliveryLabels'
import StackedSelect from './StackedSelect.vue'

/**
 * The design's environments, edited in place. The Pipeline dialog and the Cloud page both use it:
 * deploy stages name an environment, and a cloud service can differ in one.
 */
const environments = defineModel<DeliveryEnvironment[]>({ required: true })
const props = defineProps<{
  disabledReason?: string
  /** The message for a field that cannot be used, by field key. */
  problemFor: (key: string) => string | undefined
  /** Stacks the fields, for a narrow panel. */
  stacked?: boolean
  /** Said when there are none. */
  empty: string
}>()

// The Cloud page's panel stays on the page behind the Pipeline dialog, so both can show these fields at once.
const uid = useId()
const disabled = computed(() => !!props.disabledReason)
const kindOptions = Object.entries(ENVIRONMENT_KIND_LABEL).map(([value, label]) => ({ value, label }))
const approvalOptions = Object.entries(APPROVAL_LABEL).map(([value, label]) => ({ value, label }))
const full = computed(() => environments.value.length >= MAX_ENVIRONMENTS)

function add(): void {
  if (full.value || disabled.value) return
  const used = new Set(environments.value.map(e => e.kind))
  const kind = (['development', 'test', 'staging', 'production'] as const).find(k => !used.has(k)) ?? 'development'
  const names = new Set(environments.value.map(e => e.name.trim().toLowerCase()))
  const base = ENVIRONMENT_KIND_LABEL[kind]
  let name = base
  for (let n = 2; names.has(name.toLowerCase()); n++) name = `${base} ${n}`
  environments.value = [...environments.value, { id: createId(), name, kind, approval: kind === 'production' ? 'manual' : 'none' }]
}

function change(id: string, value: Partial<DeliveryEnvironment>): void {
  environments.value = environments.value.map(e => (e.id === id ? { ...e, ...value } : e))
}

function remove(id: string): void {
  environments.value = environments.value.filter(e => e.id !== id)
}
</script>

<template>
  <div class="grid min-w-0 gap-3">
    <ul
      v-if="environments.length > 0"
      class="grid gap-3"
    >
      <li
        v-for="env in environments"
        :key="env.id"
        class="grid min-w-0 gap-2 rounded-lg border border-line p-3"
        :class="props.stacked ? 'grid-cols-[minmax(0,1fr)_auto] items-end' : 'sm:grid-cols-[minmax(0,1fr)_9rem_10rem_auto] sm:items-end'"
      >
        <div class="grid min-w-0 gap-1.5">
          <Label :for="`${uid}-name-${env.id}`">Name</Label>
          <Input
            :id="`${uid}-name-${env.id}`"
            :model-value="env.name"
            :disabled="disabled"
            :aria-invalid="props.problemFor(`env:${env.id}:name`) ? true : undefined"
            :aria-describedby="props.problemFor(`env:${env.id}:name`) ? `${uid}-error-${env.id}` : undefined"
            @update:model-value="change(env.id, { name: String($event) })"
          />
        </div>
        <StackedSelect
          :model-value="env.kind"
          label="Kind"
          :options="kindOptions"
          :disabled="disabled"
          :class="props.stacked ? 'col-span-2 row-start-2' : ''"
          @update:model-value="change(env.id, { kind: $event as DeliveryEnvironment['kind'] })"
        />
        <StackedSelect
          :model-value="env.approval"
          label="Deploys"
          :options="approvalOptions"
          :disabled="disabled"
          :class="props.stacked ? 'col-span-2 row-start-3' : ''"
          @update:model-value="change(env.id, { approval: $event as DeliveryEnvironment['approval'] })"
        />
        <IconButton
          :label="`Remove environment ${env.name}`"
          :icon="Trash2"
          :disabled-reason="props.disabledReason"
          @click="remove(env.id)"
        />
        <p
          v-if="props.problemFor(`env:${env.id}:name`)"
          :id="`${uid}-error-${env.id}`"
          class="text-xs text-failure"
          :class="props.stacked ? 'col-span-2' : 'sm:col-span-4'"
        >
          {{ props.problemFor(`env:${env.id}:name`) }}
        </p>
      </li>
    </ul>
    <p
      v-else
      class="text-sm text-text-muted"
    >
      {{ props.empty }}
    </p>
    <DisabledReason
      v-slot="{ describedBy }"
      :reason="props.disabledReason ?? (full ? `Use at most ${MAX_ENVIRONMENTS} environments.` : undefined)"
    >
      <Button
        variant="outline"
        size="sm"
        class="w-fit"
        :disabled="disabled || full"
        :aria-describedby="describedBy"
        data-testid="add-environment"
        @click="add"
      >
        <Plus aria-hidden="true" /> Add environment
      </Button>
    </DisabledReason>
  </div>
</template>
