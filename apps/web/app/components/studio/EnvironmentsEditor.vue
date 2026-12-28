<script setup lang="ts">
import { createId, type DeliveryEnvironment } from '@cascade/model'
import { Plus, Trash2 } from '@lucide/vue'
import { computed, ref, useId, watch } from 'vue'
import DisabledReason from '~/components/common/DisabledReason.vue'
import IconButton from '~/components/common/IconButton.vue'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { APPROVAL_LABEL, ENVIRONMENT_KIND_LABEL } from '~/studio/deliveryLabels'
import { environmentProblems, MAX_ENVIRONMENTS, setEnvironments } from '~/studio/environments'
import StackedSelect from './StackedSelect.vue'

/**
 * The design's environments, edited in place. The Cloud and the Pipeline page both use it: a cloud
 * service can differ in one, and deploy stages name one.
 */
const props = defineProps<{
  /** Said when there are none. */
  empty: string
}>()
const studio = useStudioContext()
const doc = useStudioDocument()

const uid = useId()
const disabledReason = computed(() => (studio.editable.value ? undefined : 'Editing is unavailable here.'))
const disabled = computed(() => !!disabledReason.value)

// Edited here first, because a name being typed can be empty or taken for a moment. Every state that
// can be used goes to the design at once.
const environments = ref<DeliveryEnvironment[]>([])
// A trailing space while typing is not a change yet; the stored name never has one.
const trimmed = (value: readonly DeliveryEnvironment[]) => value.map(e => ({ ...e, name: e.name.trim() }))
watch(() => doc.value.design.delivery.environments, (value) => {
  if (JSON.stringify(trimmed(environments.value)) !== JSON.stringify(value)) environments.value = value.map(e => ({ ...e }))
}, { immediate: true })
const problems = computed(() => environmentProblems(environments.value))
function update(value: DeliveryEnvironment[]): void {
  const renamed = value.length === environments.value.length
  environments.value = value
  if (environmentProblems(value).size > 0) return
  const next = trimmed(value)
  if (JSON.stringify(next) === JSON.stringify(doc.value.design.delivery.environments)) return
  studio.execute({ ...setEnvironments(next), ...(renamed ? { coalesceKey: 'environments' } : {}) })
}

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
  update([...environments.value, { id: createId(), name, kind, approval: kind === 'production' ? 'manual' : 'none' }])
}

function change(id: string, value: Partial<DeliveryEnvironment>): void {
  update(environments.value.map(e => (e.id === id ? { ...e, ...value } : e)))
}

function remove(id: string): void {
  update(environments.value.filter(e => e.id !== id))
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
        class="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-end gap-2 rounded-lg border border-line p-3"
      >
        <div class="grid min-w-0 gap-1.5">
          <Label :for="`${uid}-name-${env.id}`">Name</Label>
          <Input
            :id="`${uid}-name-${env.id}`"
            :model-value="env.name"
            :disabled="disabled"
            :aria-invalid="problems.get(env.id) ? true : undefined"
            :aria-describedby="problems.get(env.id) ? `${uid}-error-${env.id}` : undefined"
            @update:model-value="change(env.id, { name: String($event) })"
          />
        </div>
        <StackedSelect
          :model-value="env.kind"
          label="Kind"
          :options="kindOptions"
          :disabled="disabled"
          class="col-span-2 row-start-2"
          @update:model-value="change(env.id, { kind: $event as DeliveryEnvironment['kind'] })"
        />
        <StackedSelect
          :model-value="env.approval"
          label="Deploys"
          :options="approvalOptions"
          :disabled="disabled"
          class="col-span-2 row-start-3"
          @update:model-value="change(env.id, { approval: $event as DeliveryEnvironment['approval'] })"
        />
        <IconButton
          :label="`Remove environment ${env.name}`"
          :icon="Trash2"
          :disabled-reason="disabledReason"
          @click="remove(env.id)"
        />
        <p
          v-if="problems.get(env.id)"
          :id="`${uid}-error-${env.id}`"
          class="col-span-2 text-xs text-failure"
        >
          {{ problems.get(env.id) }}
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
      :reason="disabledReason ?? (full ? `Use at most ${MAX_ENVIRONMENTS} environments.` : undefined)"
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
