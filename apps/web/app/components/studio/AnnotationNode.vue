<script setup lang="ts">
import { NodeResizer, type NodeProps, type OnResizeEnd } from '@xyflow/vue'
import { computed, inject, nextTick, ref, useId, watch } from 'vue'
import { useStudioContext } from '~/composables/useStudio'
import { annotationColor, COLOR_CLASSES } from '~/studio/colors'
import { EDIT_ANNOTATION, MIN_ANNOTATION_SIZE, resizeAnnotation, setAnnotationText } from '~/studio/pageCommands'
import type { AnnotationFlowNode } from '~/studio/projection'

/**
 * A visual-only shape on a page: rectangle, ellipse, diamond, free text, sticky note or arrow.
 * None of them is part of the model: they are not validated, simulated or planned (an included
 * note is quoted in the plan as an unverified designer note). Double-click (or Enter while it is
 * focused) edits the text in place; a selected box shape shows resize handles. Arrows are drawn
 * from their points, relative to the node's box.
 */
const props = defineProps<NodeProps<AnnotationFlowNode>>()
const studio = useStudioContext()

const annotation = computed(() => props.data.annotation)
const color = computed(() => COLOR_CLASSES[annotationColor(annotation.value.shape, annotation.value.color)])
const editing = ref(false)
const draft = ref('')
const field = ref<HTMLTextAreaElement>()
const textId = useId()

async function startEditing(): Promise<void> {
  if (!studio.editable.value || annotation.value.shape === 'arrow') return
  draft.value = annotation.value.text
  editing.value = true
  await nextTick()
  field.value?.focus()
  field.value?.select()
}

// A shape just drawn opens its text at once, as a text box or note is drawn to be written in.
const editRequest = inject(EDIT_ANNOTATION, null)
watch(() => editRequest?.value, (id) => {
  if (id && id === annotation.value.id) {
    editRequest!.value = null
    void startEditing()
  }
}, { immediate: true })

function finishEditing(commit: boolean): void {
  if (!editing.value) return
  editing.value = false
  const pageId = studio.pageId.value
  if (commit && pageId && draft.value !== annotation.value.text) {
    studio.execute(setAnnotationText(pageId, annotation.value.id, draft.value.slice(0, 1000)))
  }
}

function onResizeEnd({ params }: OnResizeEnd): void {
  const pageId = studio.pageId.value
  if (pageId) studio.execute(resizeAnnotation(pageId, annotation.value.id, params))
}

/** The arrow's points as an SVG polyline attribute. */
const arrowPoints = computed(() => (props.data.points ?? []).map(p => `${p.x},${p.y}`).join(' '))
const markerId = `arrow-head-${useId()}`

function openLink(): void {
  const target = annotation.value.linkPageId
  if (target) studio.showPage(target)
}
</script>

<template>
  <div
    class="annotation relative size-full"
    :data-shape="annotation.shape"
    @dblclick.stop="startEditing"
    @keydown.enter.self.prevent="startEditing"
  >
    <NodeResizer
      v-if="annotation.shape !== 'arrow' && props.selected && studio.editable.value"
      :min-width="MIN_ANNOTATION_SIZE"
      :min-height="MIN_ANNOTATION_SIZE"
      line-class-name="annotation-resize-line"
      handle-class-name="annotation-resize-handle"
      @resize-end="onResizeEnd"
    />
    <svg
      v-if="annotation.shape === 'arrow'"
      class="absolute inset-0 size-full overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <marker
          :id="markerId"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="8"
          markerHeight="8"
          orient="auto-start-reverse"
        >
          <path
            d="M0,0 L10,5 L0,10 z"
            class="stroke-none"
            :class="color.text"
            fill="currentColor"
          />
        </marker>
      </defs>
      <polyline
        :points="arrowPoints"
        fill="none"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        :class="[color.stroke, props.selected ? 'annotation-selected-stroke' : '']"
        :marker-end="`url(#${markerId})`"
      />
      <!-- A wide transparent stroke, so the thin arrow is easy to pick. -->
      <polyline
        :points="arrowPoints"
        fill="none"
        stroke="transparent"
        stroke-width="16"
        class="pointer-events-stroke"
      />
    </svg>
    <svg
      v-else-if="annotation.shape === 'ellipse' || annotation.shape === 'diamond'"
      class="pointer-events-none absolute inset-0 size-full"
      preserveAspectRatio="none"
      viewBox="0 0 100 100"
      aria-hidden="true"
    >
      <ellipse
        v-if="annotation.shape === 'ellipse'"
        cx="50"
        cy="50"
        rx="49"
        ry="49"
        stroke-width="2"
        vector-effect="non-scaling-stroke"
        :class="[color.stroke, color.softFill]"
      />
      <polygon
        v-else
        points="50,1 99,50 50,99 1,50"
        stroke-width="2"
        vector-effect="non-scaling-stroke"
        :class="[color.stroke, color.softFill]"
      />
    </svg>
    <div
      v-else-if="annotation.shape === 'rectangle'"
      class="pointer-events-none absolute inset-0 rounded-md border-2"
      :class="[color.border, color.fill]"
      aria-hidden="true"
    />
    <div
      v-else-if="annotation.shape === 'note'"
      class="pointer-events-none absolute inset-0 rounded-sm border shadow-sm"
      :class="[color.border, color.fill]"
      aria-hidden="true"
    />
    <div
      v-if="props.selected && annotation.shape !== 'arrow' && annotation.shape !== 'note' && annotation.shape !== 'rectangle'"
      class="pointer-events-none absolute -inset-1 rounded-md border border-dashed border-mint"
      aria-hidden="true"
    />
    <div
      v-if="props.selected && (annotation.shape === 'note' || annotation.shape === 'rectangle')"
      class="pointer-events-none absolute -inset-1 rounded-md ring-2 ring-mint"
      aria-hidden="true"
    />

    <template v-if="annotation.shape !== 'arrow'">
      <label
        v-if="editing"
        :for="textId"
        class="sr-only"
      >Text</label>
      <textarea
        v-if="editing"
        :id="textId"
        ref="field"
        v-model="draft"
        maxlength="1000"
        class="nodrag nowheel absolute inset-1 resize-none rounded-sm bg-panel/80 p-1 text-sm text-text outline-none"
        :class="annotation.shape === 'note' || annotation.shape === 'text' ? 'text-left' : 'text-center'"
        @blur="finishEditing(true)"
        @keydown.escape.stop.prevent="finishEditing(false)"
        @keydown.enter.exact.meta.prevent="finishEditing(true)"
        @keydown.enter.exact.ctrl.prevent="finishEditing(true)"
      />
      <p
        v-else-if="annotation.text"
        class="annotation-text pointer-events-none absolute inset-0 overflow-hidden p-2 text-sm whitespace-pre-wrap break-words"
        :class="[
          annotation.shape === 'note' || annotation.shape === 'text' ? 'text-left' : 'grid place-items-center text-center',
          annotation.shape === 'text' ? color.text : 'text-text',
          annotation.shape === 'diamond' ? 'px-[22%]' : '',
        ]"
      >
        {{ annotation.text }}
      </p>
      <p
        v-else-if="annotation.shape === 'text' || annotation.shape === 'note'"
        class="pointer-events-none absolute inset-0 p-2 text-sm text-text-muted italic"
        aria-hidden="true"
      >
        {{ annotation.shape === 'note' ? 'Note' : 'Text' }}
      </p>
    </template>
    <button
      v-if="props.data.linkPageName && !editing"
      type="button"
      class="nodrag absolute right-1 bottom-1 max-w-[calc(100%-8px)] truncate rounded-sm bg-panel/90 px-1.5 text-2xs leading-5 font-semibold text-text underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-mint"
      @click.stop="openLink"
    >
      Open page {{ props.data.linkPageName }}
    </button>
  </div>
</template>

<style scoped>
.annotation-selected-stroke {
  stroke-width: 3;
}

.annotation :deep(.annotation-resize-handle) {
  width: 10px;
  height: 10px;
  border: 2px solid var(--color-canvas);
  border-radius: 2px;
  background: var(--color-mint);
}

.annotation :deep(.annotation-resize-line) {
  border-color: transparent;
}

/* Only the arrow's stroke catches the pointer, so shapes underneath stay reachable. */
.pointer-events-stroke {
  pointer-events: stroke;
}

.annotation[data-shape='arrow'] {
  pointer-events: none;
}
</style>
