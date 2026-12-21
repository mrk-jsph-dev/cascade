<script setup lang="ts">
import type { Annotation } from '@cascade/model'
import { StickyNote, Trash2 } from '@lucide/vue'
import { computed, useId } from 'vue'
import { Label } from '~/components/ui/label'
import { useCommittedText } from '~/composables/useCommittedText'
import { Button } from '~/components/ui/button'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { annotationColor } from '~/studio/colors'
import { deleteAnnotations, setAnnotationColor, setAnnotationText, setNoteInPlan, setNoteLink } from '~/studio/pageCommands'
import { annotationLabel } from '~/studio/projection'

/**
 * Settings of one shape, arrow, text box or note on the page shown. Shapes are visual only. A note
 * can also be included in the plan, where it is quoted as an unverified designer note, and can
 * link to another page.
 */
const props = defineProps<{ annotation: Annotation }>()
const emit = defineEmits<{ close: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const disabled = computed(() => !studio.editable.value)
const pageId = computed(() => studio.pageId.value!)
const isNote = computed(() => props.annotation.shape === 'note')

const NO_LINK = '__none__'
const linkOptions = computed(() => [
  { value: NO_LINK, label: 'No link' },
  ...doc.value.pages.filter(p => p.id !== pageId.value).map(p => ({ value: p.id, label: p.name })),
])

const textId = useId()
const text = useCommittedText(() => props.annotation.text, {
  onCommit: value => studio.execute(setAnnotationText(pageId.value, props.annotation.id, value)),
})

function remove(): void {
  if (studio.execute(deleteAnnotations(pageId.value, [props.annotation.id]))) emit('close')
}
</script>

<template>
  <SidePanel
    :title="annotationLabel(annotation).split(':')[0]!"
    :icon="StickyNote"
    closable
    @close="emit('close')"
  >
    <div class="grid gap-4">
      <InspectorSection title="Shape">
        <p class="text-xs text-text-muted">
          {{ isNote
            ? 'A note on this page. It is not part of the architecture unless you include it in the plan.'
            : 'Visual only: not part of the architecture, the review, the simulation or the plan documents. It is drawn in the page diagram.' }}
        </p>
        <div
          v-if="annotation.shape !== 'arrow'"
          class="grid gap-1.5"
        >
          <Label :for="textId">Text</Label>
          <textarea
            :id="textId"
            v-model="text.draft.value"
            rows="4"
            maxlength="1000"
            class="rounded-md border border-control-border bg-canvas px-3 py-2 text-sm text-text placeholder:text-text-muted disabled:opacity-60"
            :disabled="disabled"
            @change="text.onChange"
          />
        </div>
        <ColorField
          label="Color"
          :value="annotation.color"
          :fallback="annotationColor(annotation.shape, undefined)"
          :disabled="disabled"
          @commit="v => studio.execute(setAnnotationColor(pageId, annotation.id, v))"
        />
      </InspectorSection>
      <InspectorSection
        v-if="isNote"
        title="Note"
      >
        <SwitchField
          label="Include in plan"
          :value="annotation.includeInPlan === true"
          :disabled="disabled"
          help="Lists the note's text in the plan under Designer notes (unverified), quoted as written. Cascade does not check it."
          @commit="v => studio.execute(setNoteInPlan(pageId, annotation.id, v))"
        />
        <SelectField
          v-if="linkOptions.length > 1"
          label="Links to page"
          :value="annotation.linkPageId ?? NO_LINK"
          :options="linkOptions"
          :disabled="disabled"
          help="The note shows a link that opens that page."
          @commit="v => studio.execute(setNoteLink(pageId, annotation.id, v === NO_LINK ? undefined : v))"
        />
      </InspectorSection>
      <InspectorSection title="Remove">
        <DisabledReason
          v-slot="{ describedBy }"
          :reason="disabled ? 'Editing is unavailable here.' : undefined"
        >
          <Button
            variant="destructive"
            size="sm"
            class="justify-self-start"
            :disabled="disabled"
            :aria-describedby="describedBy"
            @click="remove"
          >
            <Trash2 aria-hidden="true" /> Delete {{ isNote ? 'note' : 'shape' }}
          </Button>
        </DisabledReason>
      </InspectorSection>
    </div>
  </SidePanel>
</template>
