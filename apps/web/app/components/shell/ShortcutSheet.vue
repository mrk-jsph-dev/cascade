<script setup lang="ts">
import { ref } from 'vue'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Kbd } from '~/components/ui/kbd'
import { formatKeys, useShortcut, useShortcutList } from '~/composables/useShortcuts'
import { shortcut } from '~/shell/shortcutCatalog'

/**
 * Lists every currently registered shortcut, grouped. Opened with `?`. Because it reads the live
 * registry, it shows exactly the bindings active on the current page; Settings lists them all.
 */
const open = ref(false)
const groups = useShortcutList()

/**
 * The sheet is read rather than operated, so it takes focus itself on open instead of its first
 * focusable element, the "All shortcuts" link: Enter right after `?` must not navigate away.
 */
function focusSheet(event: Event): void {
  event.preventDefault()
  document.getElementById('shortcut-sheet')?.focus()
}

useShortcut({
  ...shortcut('help.shortcuts'),
  handler: () => {
    open.value = true
  },
})
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      id="shortcut-sheet"
      tabindex="-1"
      class="max-w-lg border-line-strong bg-panel focus-visible:outline-none"
      @open-auto-focus="focusSheet"
    >
      <DialogHeader>
        <DialogTitle>Keyboard shortcuts</DialogTitle>
        <DialogDescription class="text-text-muted">
          Shortcuts available on this page.
        </DialogDescription>
      </DialogHeader>
      <div class="grid gap-5">
        <section
          v-for="group in groups"
          :key="group.group"
        >
          <h3 class="mb-2 text-2xs font-semibold tracking-wide text-text-muted uppercase">
            {{ group.group }}
          </h3>
          <dl class="grid gap-1.5">
            <div
              v-for="entry in group.shortcuts"
              :key="entry.id"
              class="flex items-center justify-between gap-4 text-xs"
            >
              <dt class="text-text">
                {{ entry.description }}
              </dt>
              <dd class="flex gap-1">
                <Kbd
                  v-for="key in formatKeys(entry.keys)"
                  :key="key"
                >
                  {{ key }}
                </Kbd>
              </dd>
            </div>
          </dl>
        </section>
      </div>
      <p class="text-xs text-text-muted">
        <NuxtLink
          to="/app/settings#shortcuts"
          class="text-mint underline-offset-2 hover:underline"
          @click="open = false"
        >
          All shortcuts
        </NuxtLink>
        are listed in Settings.
      </p>
    </DialogContent>
  </Dialog>
</template>
