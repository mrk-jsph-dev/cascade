<script setup lang="ts">
import { Network } from '@lucide/vue'
import { computed } from 'vue'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { updateDocumentInfo } from '~/studio/commands'
import { displayName } from '~/studio/fieldRules'
import { designCounts } from '~/utils/designCounts'

// The panel opens on the overview, so the other two tabs load their editors when they are chosen.
const SystemRequirements = lazyDialog('Requirements', () => import('./RequirementsEditor.vue'), { inline: true })
const DocumentSettings = lazyDialog('More details', () => import('./DocumentSettings.vue'), { inline: true })

/** Shown when nothing is selected: the project itself, what the whole system must do, and the settings its parts share. */
const props = defineProps<{ tab?: string }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const disabled = computed(() => !studio.editable.value)
</script>

<template>
  <SidePanel
    title="Project"
    :icon="Network"
  >
    <Tabs :default-value="props.tab ?? 'overview'">
      <TabsList class="inspector-tabs">
        <TabsTrigger value="overview">
          Overview
        </TabsTrigger>
        <TabsTrigger value="requirements">
          Requirements
        </TabsTrigger>
        <TabsTrigger value="more">
          More details
        </TabsTrigger>
      </TabsList>
      <TabsContent
        value="overview"
        class="grid gap-4 pt-4"
      >
        <InspectorSection title="Details">
          <p
            class="mb-2 text-sm text-text"
            data-testid="design-summary"
          >
            {{ designCounts(doc) }}
          </p>
          <TextField
            data-project-name
            label="Name"
            :value="doc.name"
            :validate="displayName"
            :disabled="disabled"
            @commit="v => studio.execute(updateDocumentInfo({ name: v }))"
          />
          <ProjectDescription />
        </InspectorSection>
        <p class="text-xs text-text-muted">
          Select anything on the canvas to edit it.
        </p>
      </TabsContent>
      <TabsContent
        value="requirements"
        class="pt-4"
      >
        <SystemRequirements
          :scope="{ level: 'system' }"
          scope-label="Whole system"
        />
      </TabsContent>
      <TabsContent
        value="more"
        class="grid gap-4 pt-4"
      >
        <DocumentSettings />
      </TabsContent>
    </Tabs>
  </SidePanel>
</template>
