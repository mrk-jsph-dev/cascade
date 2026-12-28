<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { Label } from '~/components/ui/label'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { updateDocumentInfo } from '~/studio/commands'
import { description as descriptionRule } from '~/studio/fieldRules'

/** The project's description. Every design shows the same one, because the plan of each prints it. */
const studio = useStudioContext()
const doc = useStudioDocument()
const id = useId()
const disabled = computed(() => !studio.editable.value)

const text = ref(doc.value.description)
const error = ref<string | null>(null)
watch(() => doc.value.description, (value) => {
  text.value = value
})
function commit(): void {
  error.value = descriptionRule(text.value)
  if (!error.value && text.value !== doc.value.description) studio.execute(updateDocumentInfo({ description: text.value }))
}
</script>

<template>
  <div class="grid gap-1.5 pt-1">
    <Label :for="id">Description</Label>
    <textarea
      :id="id"
      v-model="text"
      rows="4"
      class="rounded-md border border-control-border bg-canvas px-3 py-2 text-sm text-text placeholder:text-text-muted disabled:opacity-60"
      :disabled="disabled"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="error ? `${id}-error` : undefined"
      data-project-description
      @change="commit"
    />
    <p
      v-if="error"
      :id="`${id}-error`"
      class="text-2xs text-failure"
      role="alert"
    >
      {{ error }}
    </p>
  </div>
</template>
