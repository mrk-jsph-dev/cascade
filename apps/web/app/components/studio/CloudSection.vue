<script setup lang="ts">
import { Check, Sparkles } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { CLOUDS, useCloudDesign } from '~/composables/useCloudDesign'
import { DELIVERY_TARGET_LABEL } from '~/studio/deliveryLabels'
import { plural } from '~/utils/designCounts'

/** The project's cloud: which one it is, and the services suggested for its components. */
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
const summary = computed(() => {
  const { services, target: id } = delivery.value
  if (services.length === 0 && !id) return 'Nothing yet. The first cloud service you add chooses the cloud.'
  return [id ? DELIVERY_TARGET_LABEL[id] : 'Cloud not chosen', plural(services.length, 'service')].join(' · ')
})
function chooseTarget(value: string): void {
  if (value === 'unresolved' || value === 'delegated') leaveOpen(value)
  else if (value !== PROPOSED) chooseCloud(value)
}
</script>

<template>
  <InspectorSection
    title="Cloud"
    :summary="summary"
    :open="delivery.services.length > 0"
    data-testid="cloud-section"
  >
    <div class="grid gap-3">
      <SelectField
        label="Main cloud"
        :value="target"
        :options="targetOptions"
        :disabled="!!(editReason ?? catalogReason)"
        help="One main cloud per project. Services that run a component get a suggested match when it changes. Add anything that runs elsewhere in your own words."
        @commit="chooseTarget"
      />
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
      <HiddenCards kind="service" />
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
      <!-- Both in one place, as high as the higher one: a line that went away or wrapped would move what is below under the pointer. -->
      <p class="grid text-xs text-text-muted *:[grid-area:1/1]">
        <span :class="{ invisible: catalogReason }">Cascade never signs in to a cloud or creates anything there.</span>
        <span v-if="catalogReason">{{ catalogReason }}</span>
      </p>
    </div>
  </InspectorSection>
</template>
