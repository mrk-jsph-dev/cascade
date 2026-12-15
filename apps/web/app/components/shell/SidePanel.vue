<script setup lang="ts">
import type { Component } from 'vue'
import { X } from '@lucide/vue'
import { ScrollArea } from '~/components/ui/scroll-area'

/**
 * Content frame for a side panel: a header (icon, h2 title, optional badge and close button), an
 * optional non-scrolling area for tabs or search, a scrollable body, and an optional footer for
 * the panel's main action. Only the body scrolls, so the header, tabs and footer stay visible
 * while long inspectors are scrolled.
 */
const props = defineProps<{
  title: string
  icon?: Component
  closable?: boolean
}>()

defineEmits<{ close: [] }>()
</script>

<template>
  <section
    class="flex h-full min-h-0 flex-col bg-panel"
    :aria-label="props.title"
  >
    <header class="flex items-center gap-2.5 px-5 pt-5 pb-3">
      <component
        :is="props.icon"
        v-if="props.icon"
        class="size-5 text-mint"
        aria-hidden="true"
      />
      <h2 class="truncate text-lg font-semibold tracking-tight text-text">
        {{ props.title }}
      </h2>
      <slot name="badge" />
      <IconButton
        v-if="props.closable"
        class="ml-auto"
        label="Close panel"
        :icon="X"
        size="icon-sm"
        @click="$emit('close')"
      />
    </header>
    <div
      v-if="$slots.toolbar"
      class="px-5 pb-3"
    >
      <slot name="toolbar" />
    </div>
    <ScrollArea class="min-h-0 flex-1">
      <div class="px-5 pb-5">
        <slot />
      </div>
    </ScrollArea>
    <div
      v-if="$slots.footer"
      class="border-t border-line px-5 py-4"
    >
      <slot name="footer" />
    </div>
  </section>
</template>
