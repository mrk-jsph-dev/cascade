<script setup lang="ts">
import { GitBranch } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { useStudioContext } from '~/composables/useStudio'

/** The library of a pipeline page: stages and practices, to click, drag or name. */
const props = defineProps<{ closable?: boolean, done?: boolean, added?: string }>()
const emit = defineEmits<{ add: [value: string], addExisting: [stageId: string], close: [], ready: [] }>()
const { selection } = useStudioContext()
const into = computed(() => {
  const { stageIds = [], waitIds = [] } = selection.value
  return stageIds.length === 1 && waitIds.length === 0 ? stageIds[0] : undefined
})
</script>

<template>
  <SidePanel
    title="Stages and steps"
    :icon="GitBranch"
    :closable="props.closable"
    @close="emit('close')"
  >
    <PipelinePracticeList
      existing
      tall
      :into="into"
      @choose="emit('add', $event)"
      @choose-existing="emit('addExisting', $event)"
      @ready="emit('ready')"
    />
    <template
      v-if="props.done"
      #footer
    >
      <div class="flex items-center gap-3">
        <p
          class="min-w-0 flex-1 truncate text-xs text-text-muted"
          data-testid="library-added"
        >
          {{ props.added ? `Added ${props.added}.` : 'Choose stages or steps to add.' }}
        </p>
        <Button
          size="sm"
          @click="emit('close')"
        >
          Done
        </Button>
      </div>
    </template>
  </SidePanel>
</template>
