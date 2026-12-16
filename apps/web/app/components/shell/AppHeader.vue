<script setup lang="ts">
import { Settings } from '@lucide/vue'
import type { ModeTab } from './ModeTabs.vue'
import type { SaveState } from './SaveStatus.vue'

/**
 * Top application bar: brand, primary mode tabs, persistence status and global actions.
 * Page actions are supplied through the `actions` slot so each one is wired to a real command (or
 * disabled with a reason) by the code that owns that command; the Settings link follows them on
 * every page. There is deliberately
 * no account menu: Cascade has no accounts.
 */
const props = defineProps<{
  tabs: ModeTab[]
  activeMode: string
  saveState?: SaveState
  savedAt?: Date
}>()
</script>

<template>
  <header class="flex h-16 shrink-0 items-center gap-10 border-b border-line bg-canvas px-5">
    <NuxtLink
      to="/"
      class="rounded-md"
      aria-label="Cascade home"
    >
      <CascadeLogo />
    </NuxtLink>
    <ModeTabs
      :tabs="props.tabs"
      :active="props.activeMode"
    />
    <div class="ml-auto flex items-center gap-4">
      <SaveStatus
        v-if="props.saveState"
        :state="props.saveState"
        :saved-at="props.savedAt"
      />
      <span
        v-if="props.saveState"
        class="h-6 w-px bg-line"
        aria-hidden="true"
      />
      <div class="flex items-center gap-2">
        <slot name="actions" />
        <IconButton
          label="Settings"
          :icon="Settings"
          variant="outline"
          size="icon-lg"
          to="/app/settings"
        />
      </div>
    </div>
  </header>
</template>
