<script setup lang="ts">
import { X } from '@lucide/vue'
import { nextTick, useId, useTemplateRef, watch } from 'vue'

/**
 * A side drawer of the landing page with its content in tabs. Before the page's script runs, and
 * without JavaScript, it is an ordinary section at the end of the page with every tab's content
 * visible, so the prerendered HTML and no-script visitors keep the full text. Once `interactive`,
 * it becomes a panel over the right edge that is shown only while open, with a tab list. It takes
 * focus on its container when it opens and closes on Escape; the page returns focus to whatever
 * opened it.
 */
const props = defineProps<{
  title: string
  tabs: ReadonlyArray<{ id: string, label: string }>
  open: boolean
  interactive: boolean
}>()
const active = defineModel<string>('active', { required: true })
const emit = defineEmits<{ close: [] }>()

const titleId = useId()
const root = useTemplateRef<HTMLElement>('root')

watch(() => props.open, async (open) => {
  if (!open) return
  await nextTick()
  root.value?.focus()
})

const tabId = (id: string) => `${id}-tab`
function onTabKeydown(event: KeyboardEvent, index: number) {
  const offset = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
  const target = event.key === 'Home' ? 0 : event.key === 'End' ? props.tabs.length - 1 : (index + offset + props.tabs.length) % props.tabs.length
  if (!offset && event.key !== 'Home' && event.key !== 'End') return
  event.preventDefault()
  active.value = props.tabs[target]!.id
  void nextTick(() => document.getElementById(tabId(active.value))?.focus())
}
</script>

<template>
  <aside
    v-show="!props.interactive || props.open"
    ref="root"
    :aria-labelledby="titleId"
    tabindex="-1"
    class="bg-panel outline-none"
    :class="props.interactive
      ? 'fixed inset-y-0 right-0 z-40 w-[min(30rem,100%)] overflow-y-auto border-l border-control-border/60 shadow-xl'
      : 'border-t border-line'"
    @keydown.esc.stop="emit('close')"
  >
    <div class="mx-auto max-w-3xl px-6 py-5">
      <div class="flex items-center gap-2">
        <h2
          :id="titleId"
          class="flex-1 text-xl font-semibold text-text"
        >
          {{ props.title }}
        </h2>
        <IconButton
          v-if="props.interactive"
          :label="`Close ${props.title}`"
          :icon="X"
          @click="emit('close')"
        />
      </div>
      <div
        v-show="props.interactive"
        v-if="props.tabs.length > 1"
        role="tablist"
        :aria-label="props.title"
        class="mt-4 flex flex-wrap gap-1 border-b border-line"
      >
        <button
          v-for="(tab, index) in props.tabs"
          :id="tabId(tab.id)"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="active === tab.id"
          :aria-controls="tab.id"
          :tabindex="active === tab.id ? 0 : -1"
          class="-mb-px border-b-2 px-2 py-2 text-sm font-medium max-sm:text-[16px]"
          :class="active === tab.id ? 'border-mint text-mint' : 'border-transparent text-text-muted hover:text-text'"
          @click="active = tab.id"
          @keydown="onTabKeydown($event, index)"
        >
          {{ tab.label }}
        </button>
      </div>
      <div class="mt-5 grid gap-8 text-sm text-text-muted max-sm:text-[16px]">
        <slot
          :panel="(id: string) => props.interactive
            ? { 'id': id, 'role': 'tabpanel', 'aria-labelledby': tabId(id), 'hidden': active !== id, 'tabindex': 0 }
            : { 'id': id, 'aria-labelledby': `${id}-title` }"
        />
      </div>
    </div>
  </aside>
</template>
