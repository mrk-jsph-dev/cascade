<script setup lang="ts">
import type { Component } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

/**
 * Primary mode navigation (Design / Simulate / Generate). Modes are routes, so each tab is a
 * link: middle-click, history and deep links work, and the active one carries
 * aria-current="page". A mode that cannot be entered yet renders as a disabled button with its
 * reason (see DisabledReason).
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
    class="flex items-center gap-1"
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
            class="inline-flex h-11 items-center gap-2.5 rounded-md px-5 text-base font-medium text-text-muted opacity-60"
          >
            <component
              :is="tab.icon"
              class="size-5"
              aria-hidden="true"
            />
            {{ tab.label }}
          </button>
        </template>
      </DisabledReason>
      <NuxtLink
        v-else
        :to="tab.to"
        :aria-current="tab.id === props.active ? 'page' : undefined"
        class="inline-flex h-11 items-center gap-2.5 rounded-md px-5 text-base font-medium transition-colors"
        :class="tab.id === props.active ? 'bg-mint text-mint-ink' : 'text-text hover:bg-elevated'"
      >
        <component
          :is="tab.icon"
          class="size-5"
          aria-hidden="true"
        />
        {{ tab.label }}
      </NuxtLink>
    </template>
  </nav>
</template>
