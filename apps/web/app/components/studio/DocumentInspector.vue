<script setup lang="ts">
import { ARCHITECTURE_STYLES, type ArchitectureStyle } from '@cascade/model'
import { Network } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { Label } from '~/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { updateDocumentInfo } from '~/studio/commands'
import { description as descriptionRule, displayName } from '~/studio/fieldRules'

/** Shown when nothing is selected: the architecture's own details and its contracts. */
const props = defineProps<{ tab?: string }>()
const emit = defineEmits<{ close: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const disabled = computed(() => !studio.editable.value)

const description = ref(doc.value.description)
const descriptionError = ref<string | null>(null)
watch(() => doc.value.description, (value) => {
  description.value = value
})

function commitDescription(): void {
  descriptionError.value = descriptionRule(description.value)
  if (!descriptionError.value && description.value !== doc.value.description) studio.execute(updateDocumentInfo({ description: description.value }))
}
</script>

<template>
  <SidePanel
    title="Architecture"
    :icon="Network"
    closable
    @close="emit('close')"
  >
    <Tabs :default-value="props.tab ?? 'overview'">
      <TabsList class="h-auto flex-wrap gap-x-3 gap-y-0 [&>[role=tab]]:min-h-9">
        <TabsTrigger value="overview">
          Overview
        </TabsTrigger>
        <TabsTrigger value="contracts">
          Contracts
        </TabsTrigger>
      </TabsList>
      <TabsContent
        value="overview"
        class="grid gap-4 pt-4"
      >
        <InspectorSection title="Details">
          <TextField
            label="Name"
            :value="doc.name"
            :validate="displayName"
            :disabled="disabled"
            @commit="v => studio.execute(updateDocumentInfo({ name: v }))"
          />
          <SelectField
            label="Style"
            :value="doc.style"
            :options="ARCHITECTURE_STYLES.map(s => ({ value: s.value, label: s.label }))"
            :disabled="disabled"
            @commit="v => studio.execute(updateDocumentInfo({ style: v as ArchitectureStyle }))"
          />
          <div class="grid gap-1.5 pt-1">
            <Label for="architecture-description">Description</Label>
            <textarea
              id="architecture-description"
              v-model="description"
              rows="4"
              class="rounded-md border border-control-border bg-canvas px-3 py-2 text-sm text-text placeholder:text-text-muted disabled:opacity-60"
              :disabled="disabled"
              :aria-invalid="descriptionError ? 'true' : undefined"
              @change="commitDescription"
            />
            <p
              v-if="descriptionError"
              class="text-2xs text-failure"
              role="alert"
            >
              {{ descriptionError }}
            </p>
          </div>
        </InspectorSection>
        <p class="text-xs text-text-muted">
          Select a component or connection on the canvas to edit it.
        </p>
      </TabsContent>
      <TabsContent
        value="contracts"
        class="pt-4"
      >
        <ContractsEditor />
      </TabsContent>
    </Tabs>
  </SidePanel>
</template>
