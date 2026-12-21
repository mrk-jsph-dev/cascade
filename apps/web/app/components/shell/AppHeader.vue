<script setup lang="ts">
import { ChevronRight, Settings } from '@lucide/vue'
import { useMediaQuery } from '@vueuse/core'
import type { ModeTab } from './ModeTabs.vue'
import type { SaveState } from './SaveStatus.vue'

/**
 * Top application bar: brand with the project breadcrumb, the mode tabs centred, then persistence
 * status and global actions.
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
  /** Project name for the breadcrumb (Projects › name); omitted where there is no project. */
  project?: string
}>()

const smUp = useMediaQuery('(min-width: 640px)')
</script>

<template>
  <header class="grid h-[64px] shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-4 border-b border-line bg-canvas px-5">
    <div class="flex min-w-0 items-center gap-6">
      <NuxtLink
        to="/"
        class="shrink-0 rounded-md"
        aria-label="Cascade home"
      >
        <CascadeLogo :with-wordmark="smUp" />
      </NuxtLink>
      <nav
        v-if="props.project"
        aria-label="Breadcrumb"
        class="min-w-0 max-lg:hidden"
      >
        <ol class="flex min-w-0 items-center gap-2 text-sm">
          <li class="shrink-0">
            <NuxtLink
              to="/app"
              class="text-mint hover:underline"
            >Projects</NuxtLink>
          </li>
          <li
            class="shrink-0 text-text-muted"
            aria-hidden="true"
          >
            <ChevronRight class="size-4" />
          </li>
          <li class="truncate font-semibold text-text">
            {{ props.project }}
          </li>
        </ol>
      </nav>
    </div>
    <ModeTabs
      :tabs="props.tabs"
      :active="props.activeMode"
    />
    <div class="flex items-center justify-end gap-3">
      <!-- Hidden below the sm breakpoint, where the header has no room for it. -->
      <SaveStatus
        v-if="props.saveState"
        class="max-sm:hidden"
        :state="props.saveState"
        :saved-at="props.savedAt"
      />
      <div class="flex items-center gap-1">
        <slot name="actions" />
        <IconButton
          label="Settings"
          :icon="Settings"
          variant="ghost"
          size="icon-lg"
          to="/app/settings"
        />
      </div>
    </div>
  </header>
</template>
