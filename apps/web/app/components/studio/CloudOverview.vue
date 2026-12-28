<script setup lang="ts">
import { Check, Cloud, GitBranch, Sparkles } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { CLOUDS, useCloudDesign } from '~/composables/useCloudDesign'
import { DELIVERY_TARGET_LABEL } from '~/studio/deliveryLabels'
import { plural } from '~/utils/designCounts'
import EnvironmentsEditor from './EnvironmentsEditor.vue'

/** Shown when nothing is selected on a cloud page: the cloud, its suggestions and the environments. */
const emit = defineEmits<{ close: [], openPipeline: [] }>()
const { doc, delivery, cloud, editReason, catalogReason, chooseCloud, leaveOpen, unhosted, suggestReason, suggest, proposed, confirmAll } = useCloudDesign()

const PROPOSED = 'proposed'
const target = computed(() => {
  const { targetDecision, target: id } = delivery.value
  return targetDecision.status === 'confirmed' ? id : targetDecision.status
})
const targetOptions = computed(() => [
  ...CLOUDS.map(c => ({ value: c.id, label: c.label })),
  ...(target.value === PROPOSED ? [{ value: PROPOSED, label: `Proposed: ${delivery.value.target ? DELIVERY_TARGET_LABEL[delivery.value.target] : 'none'} (not confirmed)` }] : []),
  { value: 'unresolved', label: 'Not decided yet' },
  { value: 'delegated', label: 'Leave to the coding agent' },
])
const summary = computed(() => [plural(delivery.value.services.length, 'service'), plural(delivery.value.connections.length, 'connection'), plural(delivery.value.environments.length, 'environment')].join(' · '))
const environmentNames = computed(() => delivery.value.environments.map(e => e.name).join(', ') || 'None yet')
function chooseTarget(value: string): void {
  if (value === 'unresolved' || value === 'delegated') leaveOpen(value)
  else if (value !== PROPOSED) chooseCloud(value)
}
</script>

<template>
  <SidePanel
    title="Cloud"
    :icon="Cloud"
    closable
    @close="emit('close')"
  >
    <div class="grid gap-4">
      <InspectorSection title="Overview">
        <p
          class="mb-2 text-sm text-text"
          data-testid="design-summary"
        >
          {{ summary }}
        </p>
        <SelectField
          label="Main cloud"
          :value="target"
          :options="targetOptions"
          :disabled="!!(editReason ?? catalogReason)"
          help="One main cloud per design. Add anything that runs elsewhere as Other."
          @commit="chooseTarget"
        />
        <p
          v-if="catalogReason"
          class="text-xs text-text-muted"
        >
          {{ catalogReason }}
        </p>
        <Button
          v-if="target === PROPOSED && delivery.target"
          variant="outline"
          size="sm"
          class="w-fit"
          :disabled="!!(editReason ?? catalogReason)"
          @click="chooseCloud(delivery.target)"
        >
          <Check aria-hidden="true" /> Confirm {{ DELIVERY_TARGET_LABEL[delivery.target] }}
        </Button>
        <p class="text-xs text-text-muted">
          Cascade never signs in to a cloud or creates anything there.
        </p>
        <ProjectDescription />
      </InspectorSection>

      <InspectorSection
        v-if="doc.nodes.length > 0 || proposed.length > 0"
        title="From the architecture"
      >
        <p
          v-if="cloud && unhosted.length > 0"
          class="text-sm [overflow-wrap:anywhere] text-text"
        >
          {{ unhosted.length === 1 ? '1 component has' : `${unhosted.length} components have` }} no service yet: {{ unhosted.map(n => n.name).join(', ') }}.
        </p>
        <div class="flex flex-wrap gap-2">
          <DisabledReason
            v-if="doc.nodes.length > 0"
            v-slot="{ describedBy }"
            :reason="suggestReason"
          >
            <Button
              variant="outline"
              size="sm"
              :disabled="!!suggestReason"
              :aria-describedby="describedBy"
              data-testid="suggest-services"
              @click="suggest"
            >
              <Sparkles aria-hidden="true" /> Suggest services for components
            </Button>
          </DisabledReason>
          <Button
            v-if="proposed.length > 0"
            variant="outline"
            size="sm"
            :disabled="!!editReason"
            data-testid="confirm-suggestions"
            @click="confirmAll"
          >
            <Check aria-hidden="true" /> {{ proposed.length === 1 ? 'Confirm the suggestion' : `Confirm all ${proposed.length} suggestions` }}
          </Button>
        </div>
      </InspectorSection>

      <InspectorSection
        title="Environments"
        :summary="environmentNames"
        :open="delivery.environments.length <= 1"
      >
        <EnvironmentsEditor empty="No environments yet. Add them to record what differs between, for example, development and production." />
      </InspectorSection>

      <InspectorSection title="Pipeline">
        <p class="text-sm text-text-muted">
          How changes reach each environment.
        </p>
        <Button
          variant="outline"
          size="sm"
          class="w-fit"
          @click="emit('openPipeline')"
        >
          <GitBranch aria-hidden="true" /> Open pipeline
        </Button>
      </InspectorSection>
    </div>
  </SidePanel>
</template>
