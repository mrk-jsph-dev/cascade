<script setup lang="ts">
import { useId } from 'vue'
import { useCommittedText } from '~/composables/useCommittedText'
import { Input } from '~/components/ui/input'

/**
 * Inspector text field that commits on change (blur or Enter) and only when the text is valid.
 * Invalid text stays in the field with its error shown and linked to the input, so nothing invalid
 * ever reaches the document.
 *
 * Escape reverts to the stored value, except inside a `[data-preserve-drafts]` container (the
 * design panels), where Escape closes the panel instead. There the draft is kept uncommitted:
 * closing hides the focused input, and the resulting blur would otherwise fire `change` and
 * commit text the user never confirmed. The next Enter, edit or focus ends that hold.
 */
const props = defineProps<{
  isDefault?: boolean
  label: string
  value: string
  validate?: (text: string) => string | null
  help?: string
  placeholder?: string
  disabled?: boolean
  mono?: boolean
}>()
const emit = defineEmits<{ commit: [value: string] }>()

const errorId = useId()
const { draft, error, commit, revert, hold, release, onChange } = useCommittedText(() => props.value, {
  validate: text => props.validate?.(text) ?? null,
  onCommit: text => emit('commit', text),
})

function onEscape(event: KeyboardEvent): void {
  if (event.target instanceof Element && event.target.closest('[data-preserve-drafts]')) hold()
  else revert()
}
</script>

<template>
  <FieldRow
    :label="props.label"
    :is-default="props.isDefault"
    :help="props.help"
  >
    <template #default="{ id, describedBy }">
      <div class="grid gap-1">
        <Input
          :id="id"
          v-model="draft"
          :placeholder="props.placeholder"
          :disabled="props.disabled"
          :class="props.mono ? 'font-mono text-xs' : ''"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="[describedBy, error ? errorId : undefined].filter(Boolean).join(' ') || undefined"
          @change="onChange"
          @input="release"
          @focus="release"
          @keydown.enter.prevent="commit"
          @keydown.escape="onEscape"
        />
        <p
          v-if="error"
          :id="errorId"
          class="text-2xs text-failure"
          role="alert"
        >
          {{ error }}
        </p>
      </div>
    </template>
  </FieldRow>
</template>
