<script setup lang="ts">
import type { Component } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

/**
 * Primary mode navigation (Design / Simulate / Generate). Modes are routes, so each tab is a
 * link: middle-click, history and deep links work, and the active one carries
 * aria-current="page". A mode that cannot be entered yet renders as a disabled button with its
 * reason (see DisabledReason). Below the sm breakpoint only the icons show; the labels stay as
 * screen-reader text so each tab keeps its name.
 */
export interface ModeTab {
  id: string
  label: string
  icon: Component
  to: RouteLocationRaw
  disabledReason?: string
}

const props = defineProps<{
  tabs: ModeTab[]
  active: string
}>()
</script>

<template>
  <nav
    aria-label="Mode"
    class="flex items-stretch gap-2 self-stretch"
  >
    <template
      v-for="tab in props.tabs"
      :key="tab.id"
    >
      <DisabledReason
        v-if="tab.disabledReason"
        :reason="tab.disabledReason"
      >
        <template #default="{ describedBy }">
          <button
            type="button"
            disabled
            :aria-describedby="describedBy"
            class="inline-flex h-full items-center gap-2 border-b-2 border-transparent px-2.5 text-sm text-text-muted opacity-60"
          >
            <component
              :is="tab.icon"
              class="size-4"
              aria-hidden="true"
            />
            <span class="max-sm:sr-only">{{ tab.label }}</span>
          </button>
        </template>
      </DisabledReason>
      <NuxtLink
        v-else
        :to="tab.to"
        :aria-current="tab.id === props.active ? 'page' : undefined"
        class="-mb-px inline-flex h-full items-center gap-2 border-b-2 px-2.5 text-sm transition-colors"
        :class="tab.id === props.active ? 'border-mint font-semibold text-mint' : 'border-transparent text-text-muted hover:text-text'"
      >
        <component
          :is="tab.icon"
          class="size-4"
          aria-hidden="true"
        />
        <span class="max-sm:sr-only">{{ tab.label }}</span>
      </NuxtLink>
    </template>
  </nav>
</template>
