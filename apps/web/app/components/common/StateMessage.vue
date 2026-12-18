<script setup lang="ts">
import type { Component } from 'vue'
import { CircleAlert, Inbox, LoaderCircle, MonitorX } from '@lucide/vue'
import { computed } from 'vue'

/**
 * Placeholder for a region that has no normal content: nothing yet (empty), work in progress
 * (loading), a failure (error) or a capability the browser/device lacks (unsupported).
 *
 * Errors use role="alert" so they are announced when they appear; loading uses role="status"
 * with aria-busy. The actions slot holds the recovery path (retry, create, import, …).
 */
type Kind = 'empty' | 'loading' | 'error' | 'unsupported'

const props = defineProps<{
  kind: Kind
  title: string
  description?: string
  icon?: Component
  /** Element for the title; 'h1' when the message is the whole page, as on the error page. */
  titleTag?: 'p' | 'h1' | 'h2'
}>()

const DEFAULT_ICONS: Record<Kind, Component> = {
  empty: Inbox,
  loading: LoaderCircle,
  error: CircleAlert,
  unsupported: MonitorX,
}

const icon = computed(() => props.icon ?? DEFAULT_ICONS[props.kind])
const role = computed(() => (props.kind === 'error' ? 'alert' : props.kind === 'loading' ? 'status' : undefined))
</script>

<template>
  <div
    class="flex flex-col items-center justify-center gap-3 px-6 py-10 text-center"
    :role="role"
    :aria-busy="props.kind === 'loading' || undefined"
  >
    <span
      class="grid size-11 place-items-center rounded-lg border"
      :class="props.kind === 'error' ? 'border-failure/40 bg-failure/10 text-failure' : 'border-line-strong bg-elevated text-text-muted'"
      aria-hidden="true"
    >
      <component
        :is="icon"
        class="size-5"
        :class="{ 'animate-spin': props.kind === 'loading' }"
      />
    </span>
    <div class="max-w-sm space-y-1">
      <component
        :is="props.titleTag ?? 'p'"
        class="text-sm font-semibold text-text"
      >
        {{ props.title }}
      </component>
      <p
        v-if="props.description"
        class="text-xs text-text-muted"
      >
        {{ props.description }}
      </p>
    </div>
    <div
      v-if="$slots.actions"
      class="flex flex-wrap justify-center gap-2"
    >
      <slot name="actions" />
    </div>
  </div>
</template>
