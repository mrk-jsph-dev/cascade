<script setup lang="ts">
import { Eye } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { useCatalog } from '~/composables/useCatalog'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { CARD_NOUN } from '~/studio/cards'
import { hiddenServices, showHiddenServices } from '~/studio/cloudCommands'
import { serviceName } from '~/studio/cloudServices'
import { hiddenStages, showHiddenStages } from '~/studio/pipelineCommands'
import { plural } from '~/utils/designCounts'

/** Names the services or stages the page leaves out, which are still in the plan, and puts them on it. Empty when there are none. */
const props = defineProps<{ kind: 'service' | 'stage' }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const { catalog } = useCatalog()
const editReason = computed(() => (studio.editable.value ? undefined : 'Editing is unavailable here.'))
const hidden = computed<string[]>(() => {
  const pageId = studio.pageId.value
  if (!pageId) return []
  return props.kind === 'stage'
    ? hiddenStages(doc.value, pageId).map(s => s.name)
    : hiddenServices(doc.value, pageId).map(s => serviceName(doc.value, s, catalog.value))
})
const message = computed(() => {
  const names = hidden.value
  const listed = names.length > 3 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : names.join(', ')
  return `${plural(names.length, CARD_NOUN[props.kind])} ${names.length === 1 ? 'is' : 'are'} not on this page: ${listed}. The plan still has ${names.length === 1 ? 'it' : 'them'}.`
})

function show(): void {
  const pageId = studio.pageId.value
  if (pageId && studio.execute(props.kind === 'stage' ? showHiddenStages(pageId) : showHiddenServices(pageId))) studio.fitRequests.value++
}
</script>

<template>
  <div
    v-if="hidden.length > 0"
    class="grid gap-2"
    :data-testid="`hidden-${props.kind}s`"
  >
    <p class="text-sm [overflow-wrap:anywhere] text-text-muted">
      {{ message }}
    </p>
    <DisabledReason
      v-slot="{ describedBy }"
      :reason="editReason"
    >
      <Button
        variant="outline"
        size="sm"
        class="w-fit"
        :disabled="!!editReason"
        :aria-describedby="describedBy"
        @click="show"
      >
        <Eye aria-hidden="true" /> {{ hidden.length === 1 ? 'Show it' : 'Show them' }}
      </Button>
    </DisabledReason>
  </div>
</template>
