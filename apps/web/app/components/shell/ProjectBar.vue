<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { ArrowLeft, Info } from '@lucide/vue'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'

/**
 * Second bar: back navigation, the project title (the page's h1) with its description, and the
 * view-level controls supplied through the `controls` slot (view switcher, zoom, full screen).
 * The info button opens a popover with details such as storage location and schema version.
 */
const props = defineProps<{
  title: string
  subtitle?: string
  backTo?: RouteLocationRaw
  backLabel?: string
}>()
</script>

<template>
  <div class="flex min-h-20 shrink-0 items-center gap-5 border-b border-line bg-canvas px-5 py-3">
    <NuxtLink
      v-if="props.backTo"
      :to="props.backTo"
      class="grid size-9 place-items-center rounded-md text-text hover:bg-elevated"
      :aria-label="props.backLabel ?? 'Back'"
    >
      <ArrowLeft
        class="size-5"
        aria-hidden="true"
      />
    </NuxtLink>
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2">
        <h1 class="truncate text-lg font-semibold text-text">
          {{ props.title }}
        </h1>
        <Popover v-if="$slots.info">
          <PopoverTrigger
            class="grid size-6 place-items-center rounded-full text-text-muted hover:text-text"
            aria-label="Project details"
          >
            <Info
              class="size-4"
              aria-hidden="true"
            />
          </PopoverTrigger>
          <PopoverContent class="w-80 border-line-strong text-xs">
            <slot name="info" />
          </PopoverContent>
        </Popover>
      </div>
      <p
        v-if="props.subtitle"
        class="truncate text-sm text-text-muted"
      >
        {{ props.subtitle }}
      </p>
    </div>
    <div class="flex shrink-0 items-center gap-3">
      <slot name="controls" />
    </div>
  </div>
</template>
