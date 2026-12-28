<script setup lang="ts">
import type { Annotation, ArrowEnd } from '@cascade/model'
import { StickyNote, Trash2 } from '@lucide/vue'
import { computed, useId } from 'vue'
import { Label } from '~/components/ui/label'
import { useCommittedText } from '~/composables/useCommittedText'
import { Button } from '~/components/ui/button'
import { useCatalog } from '~/composables/useCatalog'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { annotationColor } from '~/studio/colors'
import { targetBox } from '~/studio/arrowRouting'
import { serviceName } from '~/studio/cloudServices'
import { addAnnotation, deleteAnnotations, setAnnotationColor, setAnnotationText, setArrowEnd, setNoteInPlan, setNoteLink, type ArrowSide } from '~/studio/pageCommands'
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
const { catalog } = useCatalog()
const disabled = computed(() => !studio.editable.value)
const pageId = computed(() => studio.pageId.value!)
const isNote = computed(() => props.annotation.shape === 'note')

const NO_LINK = '__none__'
const linkOptions = computed(() => [
  { value: NO_LINK, label: 'No link' },
  ...doc.value.pages.filter(p => p.id !== pageId.value).map(p => ({ value: p.id, label: p.name })),
])

// Arrows attach to the cards and box shapes on the page. These fields are the keyboard and
// screen-reader way to attach, detach and connect, besides dragging on the canvas.
const NOT_ATTACHED = '__none__'
const encode = (end: ArrowEnd | undefined) => (end ? `${end.kind}:${end.id}` : NOT_ATTACHED)
function decode(value: string): ArrowEnd | undefined {
  if (value === NOT_ATTACHED) return undefined
  const [kind, ...rest] = value.split(':')
  return { kind: kind as ArrowEnd['kind'], id: rest.join(':') }
}
/** Every card and box shape on the page except this annotation, by name. */
const targets = computed(() => {
  const page = studio.page.value
  if (!page) return []
  const components = page.layout.nodes.flatMap((p) => {
    const node = doc.value.nodes.find(n => n.id === p.nodeId)
    return node ? [{ value: `component:${node.id}`, label: `Component: ${node.name}` }] : []
  })
  const services = (page.layout.services ?? []).flatMap((p) => {
    const service = doc.value.design.delivery.services.find(s => s.id === p.serviceId)
    return service ? [{ value: `service:${service.id}`, label: `Cloud service: ${serviceName(doc.value, service, catalog.value)}` }] : []
  })
  const stages = (page.layout.stages ?? []).flatMap((p) => {
    const stage = doc.value.design.delivery.pipeline.stages.find(s => s.id === p.stageId)
    return stage ? [{ value: `stage:${stage.id}`, label: `Stage: ${stage.name}` }] : []
  })
  const shapes = page.annotations
    .filter(a => a.shape !== 'arrow' && a.id !== props.annotation.id)
    .map(a => ({ value: `shape:${a.id}`, label: annotationLabel(a) }))
  // Shapes without text share a label ("Rectangle"); later ones are numbered so each is distinct.
  const seen = new Map<string, number>()
  return [...components, ...services, ...stages, ...shapes].map((option) => {
    const count = (seen.get(option.label) ?? 0) + 1
    seen.set(option.label, count)
    return count === 1 ? option : { ...option, label: `${option.label} (${count})` }
  })
})
const endOptions = computed(() => [{ value: NOT_ATTACHED, label: 'Not attached' }, ...targets.value])

function attach(side: ArrowSide, value: string): void {
  studio.execute(setArrowEnd(pageId.value, props.annotation.id, side, decode(value)))
}

const CONNECT_PROMPT = '__choose__'
const connectOptions = computed(() => [{ value: CONNECT_PROMPT, label: 'Choose a card or shape' }, ...targets.value])
/** Draws a new arrow from this shape to the chosen target, attached at both ends, as one step. */
function connectTo(value: string): void {
  const page = studio.page.value
  const to = decode(value)
  if (!page || !to || value === CONNECT_PROMPT) return
  const from: ArrowEnd = { kind: 'shape', id: props.annotation.id }
  const a = targetBox(page, from)
  const b = targetBox(page, to)
  if (!a || !b) return
  const centre = (box: typeof a) => ({ x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) })
  // The ends are routed onto both outlines as the arrow is added.
  const { command } = addAnnotation(pageId.value, { shape: 'arrow', points: [centre(a), centre(b)], start: from, end: to })
  studio.execute(command)
}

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
        <div class="grid gap-1.5">
          <Label :for="textId">{{ annotation.shape === 'arrow' ? 'Label' : 'Text' }}</Label>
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
        v-if="annotation.shape === 'arrow'"
        title="Ends"
      >
        <SelectField
          label="Starts at"
          :value="encode(annotation.start)"
          :options="endOptions"
          :disabled="disabled"
          help="An attached end stays on its card or shape as it moves."
          @commit="v => attach('start', v)"
        />
        <SelectField
          label="Points to"
          :value="encode(annotation.end)"
          :options="endOptions"
          :disabled="disabled"
          @commit="v => attach('end', v)"
        />
      </InspectorSection>
      <InspectorSection
        v-else-if="targets.length > 0"
        title="Connect"
      >
        <SelectField
          label="Draw an arrow to"
          :value="CONNECT_PROMPT"
          :options="connectOptions"
          :disabled="disabled"
          help="Adds an arrow from this shape, attached at both ends. On the canvas, drag one of the shape's connection points instead."
          @commit="connectTo"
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
