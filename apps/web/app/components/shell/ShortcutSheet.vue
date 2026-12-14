<script setup lang="ts">
import { ref } from 'vue'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Kbd } from '~/components/ui/kbd'
import { formatKeys, useShortcut, useShortcutList } from '~/composables/useShortcuts'

/**
 * Lists every currently registered shortcut, grouped. Opened with `?`. Because it reads the live
 * registry, it shows exactly the bindings active on the current page.
 */
const open = ref(false)
const groups = useShortcutList()

useShortcut({
  id: 'help.shortcuts',
  keys: '?',
  description: 'Show keyboard shortcuts',
  group: 'General',
  handler: () => {
    open.value = true
  },
})
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-w-lg border-line-strong bg-panel">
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
              v-for="shortcut in group.shortcuts"
              :key="shortcut.id"
              class="flex items-center justify-between gap-4 text-xs"
            >
              <dt class="text-text">
                {{ shortcut.description }}
              </dt>
              <dd class="flex gap-1">
                <Kbd
                  v-for="key in formatKeys(shortcut.keys)"
                  :key="key"
                >
                  {{ key }}
                </Kbd>
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </DialogContent>
  </Dialog>
</template>
