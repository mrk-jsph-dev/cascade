<script setup lang="ts">
import { watch } from 'vue'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '~/components/ui/resizable'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '~/components/ui/sheet'
import { useLayoutTier } from '~/composables/useLayoutTier'

/**
 * Three-pane workspace: left panel, center region, right panel (see useLayoutTier for tiers).
 *
 * Wide tier: the panels sit beside the center in a resizable group. Handles are keyboard
 * operable (arrow keys) and sizes persist to localStorage under `autoSaveId`, so each workspace
 * keeps its own layout. The left panel is always shown; the right panel is shown while
 * `rightOpen` is true.
 *
 * Medium and narrow tiers: both panels become slide-over drawers (modal sheets) bound to
 * `leftOpen` / `rightOpen`, and the center takes the full width. Entering these tiers closes
 * both drawers so content is not covered on load or rotation; returning to the wide tier
 * re-shows the right panel.
 *
 * The tier is passed to every slot as `tier`.
 */
const props = defineProps<{
  autoSaveId: string
  leftLabel: string
  rightLabel: string
}>()

const leftOpen = defineModel<boolean>('leftOpen', { default: false })
const rightOpen = defineModel<boolean>('rightOpen', { default: true })

const tier = useLayoutTier()

/**
 * Drawers receive initial focus on their container (the dialog element) rather than on the first
 * focusable control. A panel's first control is usually a close button whose tooltip would open on
 * keyboard focus; focusing the container announces the panel without that noise, Tab moves into its
 * controls, and a single Escape closes it.
 */
function focusDrawerContainer(event: Event): void {
  event.preventDefault()
  const container = event.target
  if (container instanceof HTMLElement) container.focus()
}

watch(tier, (current, previous) => {
  if (current !== 'wide') {
    leftOpen.value = false
    rightOpen.value = false
  }
  else if (previous !== undefined) {
    rightOpen.value = true
  }
}, { immediate: true })
</script>

<template>
  <div class="flex min-h-0 flex-1">
    <ResizablePanelGroup
      v-if="tier === 'wide'"
      direction="horizontal"
      :auto-save-id="props.autoSaveId"
      class="min-h-0 flex-1"
    >
      <ResizablePanel
        id="left"
        :order="1"
        :default-size="19"
        :min-size="14"
        :max-size="30"
      >
        <aside
          :aria-label="props.leftLabel"
          class="h-full border-r border-line"
        >
          <slot
            name="left"
            :tier="tier"
          />
        </aside>
      </ResizablePanel>
      <ResizableHandle :aria-label="`Resize ${props.leftLabel}`" />
      <ResizablePanel
        id="center"
        :order="2"
        :min-size="35"
      >
        <main
          id="main"
          tabindex="-1"
          class="flex h-full min-h-0 flex-col outline-none"
        >
          <slot
            name="center"
            :tier="tier"
          />
        </main>
      </ResizablePanel>
      <ResizableHandle
        v-if="rightOpen"
        :aria-label="`Resize ${props.rightLabel}`"
      />
      <ResizablePanel
        v-if="rightOpen"
        id="right"
        :order="3"
        :default-size="25"
        :min-size="18"
        :max-size="38"
      >
        <aside
          :aria-label="props.rightLabel"
          class="h-full border-l border-line"
        >
          <slot
            name="right"
            :tier="tier"
          />
        </aside>
      </ResizablePanel>
    </ResizablePanelGroup>

    <template v-else>
      <main
        id="main"
        tabindex="-1"
        class="flex min-h-0 flex-1 flex-col outline-none"
      >
        <slot
          name="center"
          :tier="tier"
        />
      </main>
      <Sheet v-model:open="leftOpen">
        <SheetContent
          side="left"
          class="w-[min(22rem,90vw)] border-line bg-panel p-0"
          @open-auto-focus="focusDrawerContainer"
        >
          <SheetTitle class="sr-only">
            {{ props.leftLabel }}
          </SheetTitle>
          <SheetDescription class="sr-only">
            {{ props.leftLabel }} panel
          </SheetDescription>
          <slot
            name="left"
            :tier="tier"
          />
        </SheetContent>
      </Sheet>
      <Sheet v-model:open="rightOpen">
        <SheetContent
          side="right"
          class="w-[min(26rem,92vw)] border-line bg-panel p-0"
          @open-auto-focus="focusDrawerContainer"
        >
          <SheetTitle class="sr-only">
            {{ props.rightLabel }}
          </SheetTitle>
          <SheetDescription class="sr-only">
            {{ props.rightLabel }} panel
          </SheetDescription>
          <slot
            name="right"
            :tier="tier"
          />
        </SheetContent>
      </Sheet>
    </template>
  </div>
</template>
