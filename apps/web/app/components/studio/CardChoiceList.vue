<script setup lang="ts">
import { Search } from '@lucide/vue'
import { nextTick, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import type { CardChoice } from '~/studio/addList'
import { MAX_OWN_WORDS } from '~/studio/cardText'

/**
 * A searchable list of what can be added (a combobox over a listbox). The parent says what is
 * listed for the query, which it reads through `v-model:query`. A line with `expanded` opens or
 * closes a set in place and keeps the choice on that line.
 */
const props = defineProps<{
  options: readonly CardChoice[]
  searchLabel: string
  listLabel: string
  placeholder: string
  /** Why nothing can be chosen, if so. */
  disabledNote?: string
  /** Why entries are still missing, if so. */
  incomplete?: string
}>()
/**
 * Read once: a list that opened incomplete keeps one height and the line that said so. It often lies
 * above its button, where growing or losing a line would move every entry under the pointer.
 */
const steady = props.incomplete !== undefined
const query = defineModel<string>('query', { required: true })
const emit = defineEmits<{ choose: [option: CardChoice], close: [] }>()
const id = useId()
const active = ref(0)
const input = useTemplateRef<HTMLInputElement>('input')
const list = useTemplateRef<HTMLElement>('list')

watch(query, () => {
  active.value = 0
})
watch(active, () => {
  list.value?.querySelector(`[id="${CSS.escape(`${id}-${active.value}`)}"]`)?.scrollIntoView({ block: 'nearest' })
}, { flush: 'post' })
onMounted(() => void nextTick(() => input.value?.focus()))

function choose(option: CardChoice | undefined): void {
  if (option && !props.disabledNote) emit('choose', option)
}

function onKeydown(event: KeyboardEvent): void {
  const count = props.options.length
  if (event.key === 'ArrowDown' && count) active.value = (active.value + 1) % count
  else if (event.key === 'ArrowUp' && count) active.value = (active.value - 1 + count) % count
  else if (event.key === 'Enter') choose(props.options[active.value])
  else if (event.key === 'Escape') {
    emit('close')
    return
  }
  else return
  event.preventDefault()
  event.stopPropagation()
}

function onDragStart(event: DragEvent, option: CardChoice): void {
  if (!option.drag || props.disabledNote || !event.dataTransfer) {
    event.preventDefault()
    return
  }
  for (const [type, data] of Object.entries(option.drag)) event.dataTransfer.setData(type, data)
  event.dataTransfer.effectAllowed = 'copy'
}
</script>

<template>
  <div class="grid min-w-0 gap-2">
    <div class="relative">
      <Search
        class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-text-muted"
        aria-hidden="true"
      />
      <input
        ref="input"
        v-model="query"
        type="text"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded="true"
        aria-autocomplete="list"
        :aria-controls="`${id}-list`"
        :aria-activedescendant="props.options[active] ? `${id}-${active}` : undefined"
        :aria-label="props.searchLabel"
        :placeholder="props.placeholder"
        :maxlength="MAX_OWN_WORDS"
        autocomplete="off"
        class="h-9 w-full rounded-lg border border-control-border bg-canvas pr-2 pl-8 text-sm text-text transition-colors outline-none focus-visible:border-mint focus-visible:bg-panel focus-visible:ring-2 focus-visible:ring-mint/30"
        @keydown="onKeydown"
      >
      <span
        class="sr-only"
        aria-live="polite"
      >{{ props.options.length === 0 ? 'Nothing listed.' : `${props.options.length} choices.` }}</span>
    </div>
    <p
      v-if="props.disabledNote"
      class="text-xs text-text-muted"
    >
      {{ props.disabledNote }}
    </p>
    <ul
      :id="`${id}-list`"
      ref="list"
      role="listbox"
      :aria-label="props.listLabel"
      :class="steady ? 'h-[min(24rem,50vh)]' : 'max-h-[min(24rem,50vh)]'"
      class="grid auto-rows-max grid-cols-[minmax(0,1fr)] gap-0.5 overflow-y-auto"
    >
      <template
        v-for="(option, index) in props.options"
        :key="option.key"
      >
        <li
          v-if="option.heading"
          role="presentation"
          class="px-2 pt-2 pb-1 text-2xs font-semibold tracking-wide text-text-muted uppercase first:pt-1"
        >
          {{ option.heading }}
        </li>
        <!-- Hover follows pointermove, so a list opening under a resting pointer keeps the arrow keys' choice. -->
        <li
          :id="`${id}-${index}`"
          role="option"
          :aria-selected="index === active"
          :aria-disabled="props.disabledNote ? true : undefined"
          :draggable="!!option.drag && !props.disabledNote"
          :data-choice="option.value ?? option.opens"
          class="flex min-w-0 cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm aria-disabled:cursor-not-allowed aria-disabled:opacity-60 pointer-coarse:min-h-11"
          :class="index === active ? 'bg-mint-soft' : 'hover:bg-elevated'"
          @pointermove="active = index"
          @click="choose(option)"
          @dragstart="onDragStart($event, option)"
        >
          <component
            :is="option.icon"
            class="size-5 shrink-0 text-text-muted"
            aria-hidden="true"
          />
          <span class="min-w-0">
            <span
              v-if="option.expanded !== undefined"
              class="sr-only"
            >{{ option.expanded ? 'Hide' : 'Show' }} </span>
            <span class="block font-semibold text-text [overflow-wrap:anywhere]">{{ option.label }}</span>
            <span
              v-if="option.detail"
              class="block text-xs text-text-muted"
            >{{ option.detail }}</span>
          </span>
        </li>
      </template>
    </ul>
    <p
      v-if="steady || props.incomplete"
      class="min-h-[1lh] px-1 text-xs text-text-muted"
    >
      {{ props.incomplete }}
    </p>
  </div>
</template>
