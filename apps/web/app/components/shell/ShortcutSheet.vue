<script setup lang="ts">
import { type Component, ref, shallowRef, watch } from 'vue'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Kbd } from '~/components/ui/kbd'
import { formatKeys, openShortcutSheet, shortcutSheetNote, shortcutSheetOpen as open, shortcutSheetView as view, useShortcut, useShortcutList } from '~/composables/useShortcuts'
import { shortcut } from '~/shell/globalShortcuts'

/**
 * Lists every currently registered shortcut, grouped. Opened with `?` or a page's Help button.
 * "This page" reads the live registry, so it shows exactly the bindings active here; "All pages"
 * lists the whole catalog. A page can add a note below its keys (`shortcutSheetNote`), such as
 * the canvas pointer gestures.
 */
const groups = useShortcutList()
const VIEWS = [{ id: 'page' as const, label: 'This page' }, { id: 'all' as const, label: 'All pages' }]

/**
 * The sheet is read rather than operated, so it takes focus itself on open instead of its first
 * focusable element, a view switch: Enter right after `?` must not change the view.
 */
function focusSheet(event: Event): void {
  event.preventDefault()
  document.getElementById('shortcut-sheet')?.focus()
}

// The whole catalog loads when "All pages" is first shown. Every page carries this sheet, so a failed
// download is handled here in a few lines instead of with lazyDialog, whose message is larger.
const reference = shallowRef<Component>()
const referenceFailed = ref(false)
async function loadReference(): Promise<void> {
  try {
    reference.value = (await import('./ShortcutReference.vue')).default
  }
  catch {
    referenceFailed.value = true
  }
}
watch(() => open.value && view.value === 'all', shown => shown && !reference.value && void loadReference())

// A page with no shortcuts of its own (the landing page) opts out with `shortcutSheet: false`.
const route = useRoute()
useShortcut({
  ...shortcut('help.shortcuts'),
  when: () => route.meta.shortcutSheet !== false,
  handler: () => openShortcutSheet('page'),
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
          Shortcuts do not fire while you type in a text field.
        </DialogDescription>
      </DialogHeader>
      <div
        role="group"
        aria-label="Show shortcuts for"
        class="flex gap-1 rounded-lg bg-elevated p-1"
      >
        <button
          v-for="option in VIEWS"
          :key="option.id"
          type="button"
          class="h-7 flex-1 rounded-md text-xs font-medium text-text-muted hover:text-text aria-pressed:bg-panel aria-pressed:text-text aria-pressed:shadow-sm"
          :aria-pressed="view === option.id"
          @click="view = option.id"
        >
          {{ option.label }}
        </button>
      </div>
      <div
        v-if="view === 'page'"
        class="grid max-h-[60dvh] gap-5 overflow-y-auto"
      >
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
              <dd class="flex flex-wrap items-center justify-end gap-1">
                <template
                  v-for="(keys, index) in entry.keys"
                  :key="keys"
                >
                  <span
                    v-if="index > 0"
                    class="text-text-muted"
                  >or</span>
                  <Kbd
                    v-for="key in formatKeys(keys)"
                    :key="key"
                  >
                    {{ key }}
                  </Kbd>
                </template>
              </dd>
            </div>
          </dl>
        </section>
        <component
          :is="shortcutSheetNote.component"
          v-if="shortcutSheetNote"
        />
      </div>
      <div
        v-else
        class="max-h-[60dvh] overflow-y-auto"
      >
        <component
          :is="reference"
          v-if="reference"
        />
        <p
          v-else-if="referenceFailed"
          role="alert"
          class="text-sm text-text-muted"
        >
          The list did not load. Check your connection. If it keeps failing, reload the page.
          <button
            type="button"
            class="font-medium text-mint underline"
            @click="loadReference"
          >
            Try again
          </button>
        </p>
      </div>
    </DialogContent>
  </Dialog>
</template>
