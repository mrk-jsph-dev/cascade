<script setup lang="ts">
import { Cloud } from '@lucide/vue'
import { Button } from '~/components/ui/button'

/** The library of a cloud page: the chosen cloud's services, to click, drag or name. */
const props = defineProps<{ closable?: boolean, done?: boolean, added?: string }>()
const emit = defineEmits<{ add: [value: string], addExisting: [serviceId: string], close: [], ready: [] }>()
</script>

<template>
  <SidePanel
    title="Cloud services"
    :icon="Cloud"
    :closable="props.closable"
    @close="emit('close')"
  >
    <CloudServiceList
      existing
      tall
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
          {{ props.added ? `Added ${props.added}.` : 'Choose services to add.' }}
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
