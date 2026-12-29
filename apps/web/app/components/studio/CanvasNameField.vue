<script setup lang="ts">
import { useId, useTemplateRef, onMounted } from 'vue'
import { useCommittedText } from '~/composables/useCommittedText'
import { useStudioDocument } from '~/composables/useStudio'
import type { CardRef } from '~/studio/cards'
import { componentNameRule, displayName } from '~/studio/fieldRules'

/**
 * Edits a card's name in place. Enter, Escape and a click elsewhere all keep what was typed, as one
 * undo step. An invalid name keeps the field open with its reason, so nothing is dropped without
 * being said; Escape then goes back to the name the card has.
 */
const props = defineProps<{
  card: CardRef
  name: string
  /** Over the card's name, in pane pixels. */
  box: { x: number, y: number, width: number, height: number }
}>()
const emit = defineEmits<{ rename: [name: string], close: [] }>()
const doc = useStudioDocument()
const input = useTemplateRef<HTMLInputElement>('input')
const errorId = useId()

const componentName = componentNameRule(() => doc.value.nodes.filter(node => node.id !== props.card.id).map(node => node.name))
/** A cloud service's name need not be unique, and an empty one goes back to its default. */
const rule = (text: string) => (props.card.kind === 'component' ? componentName(text) : text === '' && props.card.kind === 'service' ? null : displayName(text))
const { draft, error, commit, revert } = useCommittedText(() => props.name, {
  validate: rule,
  onCommit: text => emit('rename', text),
})

function save(): void {
  if (commit()) emit('close')
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter') save()
  else if (event.key === 'Escape') {
    if (error.value || !commit()) revert()
    emit('close')
  }
  else return
  event.preventDefault()
  event.stopPropagation()
}

function onBlur(): void {
  // A blur to elsewhere on the page saves; an invalid name stays open with its reason.
  if (!input.value?.isConnected) return
  save()
}

onMounted(() => {
  input.value?.focus()
  input.value?.select()
})
</script>

<template>
  <div
    class="nodrag nopan nowheel absolute top-0 left-0 z-20"
    :style="{ transform: `translate(${Math.round(props.box.x)}px, ${Math.round(props.box.y)}px)`, width: `${Math.max(160, Math.round(props.box.width))}px` }"
    data-testid="canvas-name-field"
  >
    <input
      ref="input"
      v-model="draft"
      type="text"
      :aria-label="`Name of ${props.name}`"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="error ? errorId : undefined"
      autocomplete="off"
      spellcheck="false"
      class="w-full rounded-md border bg-panel px-2 text-sm font-semibold text-text shadow-sm outline-none focus-visible:ring-2"
      :class="error ? 'border-failure focus-visible:ring-failure/30' : 'border-mint focus-visible:ring-mint/30'"
      :style="{ height: `${Math.max(28, Math.round(props.box.height))}px` }"
      @keydown="onKeydown"
      @blur="onBlur"
    >
    <p
      v-if="error"
      :id="errorId"
      class="mt-1 rounded-md border border-failure/40 bg-panel px-2 py-1 text-2xs text-failure shadow-sm"
      role="alert"
    >
      {{ error }}
    </p>
  </div>
</template>
