<script setup lang="ts">
import { type Component, shallowRef, watch } from 'vue'
import { toast } from 'vue-sonner'
import { openShortcutSheet, shortcutSheetOpen as open, useShortcut } from '~/composables/useShortcuts'
import { shortcut } from '~/shell/globalShortcuts'

/**
 * Downloads the shortcut sheet when it is first asked for, so pages do not carry it. The sheet then
 * mounts already open.
 */
const sheet = shallowRef<Component>()

async function load(): Promise<void> {
  if (sheet.value) return
  try {
    sheet.value = (await import('./ShortcutSheet.vue')).default
  }
  catch {
    // Closing undoes the request, so asking again tries again.
    open.value = false
    toast.error('Keyboard shortcuts did not load. Check your connection, then try again.', { id: 'shortcut-sheet-load' })
  }
}
watch(open, shown => shown && void load(), { immediate: true })

// A page with no shortcuts of its own (the landing page) opts out with `shortcutSheet: false`.
const route = useRoute()
useShortcut({
  ...shortcut('help.shortcuts'),
  when: () => route.meta.shortcutSheet !== false,
  handler: () => openShortcutSheet('page'),
})
</script>

<template>
  <component
    :is="sheet"
    v-if="sheet"
  />
</template>
