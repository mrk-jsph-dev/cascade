<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '~/components/ui/sheet'

const props = defineProps<{
  id: string
  label: string
  side: 'left' | 'right'
  docked: boolean
}>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ activated: [], restoreFocus: [] }>()
const dockHost = useTemplateRef<HTMLElement>('dockHost')
const drawerHost = useTemplateRef<HTMLElement>('drawerHost')
// Move one editor between hosts so uncommitted fields survive drawer closure and resize.
const host = computed(() => props.docked ? dockHost.value : drawerHost.value)
// A docked panel starts 82 px down (16 px under them), below the project and page-action groups floating over the
// top of the editor.
</script>

<template>
  <aside
    v-if="docked"
    v-show="open"
    :id="id"
    ref="dockHost"
    :aria-label="label"
    class="min-h-0 shrink-0 overflow-hidden bg-panel outline-none"
    :class="side === 'left'
      ? 'order-first mt-[82px] mb-4 ml-4 w-[280px] rounded-xl border border-control-border/60 shadow-sm'
      : 'order-last mt-[82px] mb-4 mr-4 w-[340px] rounded-xl border border-control-border/60 shadow-sm'"
    tabindex="-1"
  />
  <Sheet
    v-else
    v-model:open="open"
  >
    <SheetContent
      :side="side"
      class="w-[min(26rem,92vw)] gap-0 border-line bg-panel p-0 [&>[data-slot=sheet-close]]:hidden"
      data-page-shortcuts
      @open-auto-focus.prevent="emit('activated')"
      @close-auto-focus.prevent="emit('restoreFocus')"
    >
      <SheetTitle class="sr-only">
        {{ label }}
      </SheetTitle>
      <SheetDescription class="sr-only">
        {{ label }} workspace panel
      </SheetDescription>
      <aside
        :id="id"
        ref="drawerHost"
        :aria-label="label"
        class="h-full min-h-0 outline-none"
        tabindex="-1"
      />
    </SheetContent>
  </Sheet>
  <Teleport
    :to="host ?? 'body'"
    :disabled="!host"
  >
    <div
      v-show="open && host"
      class="h-full min-h-0"
      data-preserve-drafts
    >
      <PanelBoundary :label="label">
        <slot />
      </PanelBoundary>
    </div>
  </Teleport>
</template>
