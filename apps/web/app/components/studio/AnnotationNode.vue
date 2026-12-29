<script setup lang="ts">
import { NodeResizer, type NodeProps, type OnResizeEnd } from '@xyflow/vue'
import { computed, inject, nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import { EMPTY_SELECTION, useStudioContext } from '~/composables/useStudio'
import { useLineHops } from '~/composables/useLineHops'
import { deleteItems } from '~/studio/cards'
import { annotationColor, COLOR_CLASSES } from '~/studio/colors'
import { fontStyle, STROKE_DASH, STROKE_PX } from '~/studio/styles'
import { EDIT_ANNOTATION, MIN_ANNOTATION_SIZE, setAnnotationText } from '~/studio/pageCommands'
import { ARROW_PADDING, type AnnotationFlowNode } from '~/studio/projection'
import { labelAnchor } from '~/utils/edgeLabel'
import { penPath } from '~/utils/penPath'
import { roundedPath } from '~/utils/roundedPath'
import { resizeAnnotation } from '~/studio/drawingCommands'

/**
 * A drawing on a page: rectangle, ellipse, diamond, free text, sticky note, arrow or pen stroke.
 * Double-click (or Enter while it is focused) edits the text in place, and every way of leaving
 * the text keeps it; a selected box shape or stroke shows resize handles. Arrows are drawn
 * like connections: their points (relative to the node's box) as a path with rounded bends, a thin
 * line, the same closed arrowhead and their text as a pill label on the longest straight leg;
 * double-click edits the label in place. The
 * style (background, text color and size, weight, alignment, line pattern and weight, arrowheads)
 * uses named palette colors and size steps only.
 */
const props = defineProps<NodeProps<AnnotationFlowNode>>()
const studio = useStudioContext()

const annotation = computed(() => props.data.annotation)
/** Drawn as a line rather than a box: an arrow or a pen stroke. */
const isLine = computed(() => annotation.value.shape === 'arrow' || annotation.value.shape === 'draw')
const color = computed(() => COLOR_CLASSES[annotationColor(annotation.value.shape, annotation.value.color)])
const style = computed(() => annotation.value.style ?? {})
/** Background classes: none, a palette fill, or the shape color's soft fill. */
const fill = computed(() => {
  const value = style.value.fill
  if (value === 'none') return { div: 'bg-transparent', svg: 'fill-none' }
  const classes = value ? COLOR_CLASSES[value] : color.value
  return { div: classes.fill, svg: classes.softFill }
})
const textClass = computed(() => (style.value.textColor ? COLOR_CLASSES[style.value.textColor].text : undefined))
/** Text size, typeface, weight, slant and alignment, as inline values (they are dynamic). */
const textStyle = computed(() => ({
  ...fontStyle(style.value, 1.3),
  ...(style.value.bold ? { fontWeight: 600 } : {}),
  ...(style.value.italic ? { fontStyle: 'italic' } : {}),
  ...(style.value.align ? { textAlign: style.value.align, justifyItems: style.value.align === 'left' ? 'start' : style.value.align === 'right' ? 'end' : 'center' } : {}),
}))
/** Line weight in pixels and dash pattern, for borders and arrows. */
const lineWidth = computed(() => (style.value.strokeWidth ? STROKE_PX[style.value.strokeWidth] : undefined))
const lineDash = computed(() => (style.value.stroke ? STROKE_DASH[style.value.stroke] : undefined))
const borderStyle = computed(() => ({
  ...(lineWidth.value === undefined ? {} : { borderWidth: `${lineWidth.value}px` }),
  ...(style.value.stroke && style.value.stroke !== 'solid' ? { borderStyle: style.value.stroke } : {}),
}))
const heads = computed(() => style.value.arrowheads ?? 'end')
/** Where the arrow's label sits: the middle of its longest straight leg, as on connections. */
const labelPoint = computed(() => {
  const points = props.data.points ?? []
  return points.length < 2 ? undefined : labelAnchor(points)
})
/**
 * Stroke and arrowhead colors. A line with a color of its own always shows it, also while it is
 * selected, so that choosing a color shows at once; its handles say that it is selected. Without
 * one it is drawn like a connection, which turns mint when selected.
 */
const arrowStroke = computed(() => (annotation.value.color ? color.value.stroke : props.selected ? 'stroke-mint' : annotation.value.shape === 'draw' ? 'stroke-text' : 'stroke-line-strong'))
const arrowHead = computed(() => (annotation.value.color ? color.value.text : props.selected ? 'text-mint' : 'text-line-strong'))
/** Line weight: the connections' 1.5 px (2 px selected), or 2 px for the pen, unless a weight is chosen. */
const arrowWidth = computed(() => (lineWidth.value ?? (annotation.value.shape === 'draw' ? 2 : 1.5)) + (props.selected ? 0.5 : 0))

const editing = ref(false)
const draft = ref('')
const field = ref<HTMLTextAreaElement>()
const labelField = ref<HTMLInputElement>()
const textId = useId()

async function startEditing(typed = ''): Promise<void> {
  if (!studio.editable.value || annotation.value.shape === 'draw') return
  draft.value = typed || annotation.value.text
  editing.value = true
  await nextTick()
  const target = annotation.value.shape === 'arrow' ? labelField.value : field.value
  target?.focus()
  // What was typed already is kept, and typing goes on after it.
  if (!typed) target?.select()
}

// A shape just drawn opens its text at once, as a text box or note is drawn to be written in.
const editRequest = inject(EDIT_ANNOTATION, null)
watch(() => editRequest?.value, (request) => {
  if (request && request.id === annotation.value.id) {
    editRequest!.value = null
    void startEditing(request.typed)
  }
}, { immediate: true })

/** Ends editing and keeps the text. From the keyboard the focus goes back to the drawing. */
function finishEditing(refocus = false): void {
  if (!editing.value) return
  editing.value = false
  const pageId = studio.pageId.value
  const { id, text, shape } = annotation.value
  if (!pageId) return
  if (shape === 'text' && draft.value.trim() === '') {
    // Text with no words would be an invisible item.
    if (studio.execute(deleteItems({ annotationIds: [id] }, pageId))) studio.select(EMPTY_SELECTION)
    return
  }
  if (draft.value !== text) studio.execute(setAnnotationText(pageId, id, draft.value.slice(0, 1000)))
  if (refocus) void nextTick(() => root.value?.closest<HTMLElement>('.vue-flow__node')?.focus())
}

// Text with no words must not stay behind unseen, also when its field never got the focus. Right after
// an undo it stays, because deleting it would take away the redo that brings the words back.
watch(() => props.selected, (selected) => {
  const { id, text, shape } = annotation.value
  const pageId = studio.pageId.value
  if (selected || editing.value || shape !== 'text' || text.trim() !== '' || !pageId || !studio.editable.value) return
  if (studio.travelledTo.value === studio.document.value || !studio.page.value?.annotations.some(a => a.id === id)) return
  studio.execute(deleteItems({ annotationIds: [id] }, pageId))
})

function onResizeEnd({ params }: OnResizeEnd): void {
  const pageId = studio.pageId.value
  if (!pageId) return
  // A stroke's node has room around it for the width of the line.
  const inset = annotation.value.shape === 'draw' ? ARROW_PADDING : 0
  studio.execute(resizeAnnotation(pageId, annotation.value.id, { x: params.x + inset, y: params.y + inset, width: params.width - 2 * inset, height: params.height - 2 * inset }))
}

const root = useTemplateRef<HTMLElement>('root')
/** The arrow's path, with rounded bends, or the pen's curve. */
const isArrow = computed(() => annotation.value.shape === 'arrow')
const hopping = useLineHops(() => (isArrow.value ? roundedPath(props.data.points ?? []) : undefined), () => ({ x: props.positionAbsoluteX, y: props.positionAbsoluteY }))
const linePath = computed(() => hopping.value ?? penPath(props.data.points ?? []))
const markerId = `arrow-head-${useId()}`

function openLink(): void {
  const target = annotation.value.linkPageId
  if (target) studio.showPage(target)
}
</script>

<template>
  <div
    ref="root"
    class="annotation relative size-full"
    :data-shape="annotation.shape"
    @dblclick.stop="startEditing()"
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
      v-if="isLine"
      class="absolute inset-0 size-full overflow-visible"
      aria-hidden="true"
    >
      <defs v-if="annotation.shape === 'arrow'">
        <!-- The canvas library's closed arrowhead, sized in line widths as on connections. -->
        <marker
          :id="markerId"
          viewBox="-10 -10 20 20"
          refX="0"
          refY="0"
          markerWidth="16"
          markerHeight="16"
          markerUnits="strokeWidth"
          orient="auto-start-reverse"
        >
          <polyline
            points="-5,-4 0,0 -5,4 -5,-4"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="1"
            stroke="currentColor"
            fill="currentColor"
            :class="arrowHead"
          />
        </marker>
      </defs>
      <path
        :d="linePath"
        fill="none"
        :stroke-width="arrowWidth"
        :stroke-dasharray="lineDash"
        stroke-linecap="round"
        stroke-linejoin="round"
        :class="arrowStroke"
        :marker-end="annotation.shape === 'draw' || heads === 'none' ? undefined : `url(#${markerId})`"
        :marker-start="annotation.shape === 'arrow' && heads === 'both' ? `url(#${markerId})` : undefined"
      />
      <!-- A wide transparent stroke, so the thin arrow is easy to pick. -->
      <path
        :d="linePath"
        fill="none"
        stroke="transparent"
        stroke-width="16"
        class="pointer-events-stroke"
      />
    </svg>
    <template v-if="annotation.shape === 'arrow' && labelPoint">
      <label
        v-if="editing"
        :for="textId"
        class="sr-only"
      >Label</label>
      <input
        v-if="editing"
        :id="textId"
        ref="labelField"
        v-model="draft"
        maxlength="1000"
        class="nodrag nowheel absolute w-40 -translate-x-1/2 -translate-y-1/2 rounded-full border border-mint bg-panel px-2 py-0.5 text-center text-2xs text-text outline-none"
        :style="{ left: `${labelPoint.x}px`, top: `${labelPoint.y}px` }"
        @blur="finishEditing()"
        @keydown.escape.stop.prevent="finishEditing(true)"
        @keydown.enter.stop.prevent="finishEditing(true)"
      >
      <p
        v-else-if="annotation.text"
        class="arrow-label pointer-events-none absolute max-w-60 -translate-x-1/2 -translate-y-1/2 truncate rounded-full border bg-panel px-2 py-0.5 text-2xs font-medium whitespace-nowrap text-text"
        :class="[textClass, props.selected ? 'border-mint' : 'border-control-border']"
        :style="{ left: `${labelPoint.x}px`, top: `${labelPoint.y}px`, ...textStyle }"
      >
        {{ annotation.text }}
      </p>
    </template>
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
        :stroke-width="lineWidth ?? 2"
        :stroke-dasharray="lineDash"
        vector-effect="non-scaling-stroke"
        :class="[color.stroke, fill.svg]"
      />
      <polygon
        v-else
        points="50,1 99,50 50,99 1,50"
        :stroke-width="lineWidth ?? 2"
        :stroke-dasharray="lineDash"
        vector-effect="non-scaling-stroke"
        :class="[color.stroke, fill.svg]"
      />
    </svg>
    <div
      v-else-if="annotation.shape === 'rectangle'"
      class="pointer-events-none absolute inset-0 rounded-md border-2"
      :class="[color.border, fill.div]"
      :style="borderStyle"
      aria-hidden="true"
    />
    <div
      v-else-if="annotation.shape === 'note'"
      class="pointer-events-none absolute inset-0 rounded-sm border shadow-sm"
      :class="[color.border, fill.div]"
      :style="borderStyle"
      aria-hidden="true"
    />
    <div
      v-if="props.selected && !isLine && annotation.shape !== 'note' && annotation.shape !== 'rectangle'"
      class="pointer-events-none absolute inset-0 border border-dashed border-mint"
      aria-hidden="true"
    />
    <div
      v-if="props.selected && (annotation.shape === 'note' || annotation.shape === 'rectangle')"
      class="pointer-events-none absolute inset-0 rounded-sm ring-2 ring-mint"
      aria-hidden="true"
    />

    <template v-if="!isLine">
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
        @blur="finishEditing()"
        @keydown.escape.stop.prevent="finishEditing(true)"
        @keydown.enter.exact.meta.stop.prevent="finishEditing(true)"
        @keydown.enter.exact.ctrl.stop.prevent="finishEditing(true)"
      />
      <p
        v-else-if="annotation.text"
        class="annotation-text pointer-events-none absolute inset-0 overflow-hidden p-2 text-sm whitespace-pre-wrap break-words"
        :class="[
          annotation.shape === 'note' || annotation.shape === 'text' ? 'text-left' : 'grid place-items-center text-center',
          textClass ?? (annotation.shape === 'text' ? color.text : 'text-text'),
          annotation.shape === 'diamond' ? 'px-[22%]' : '',
        ]"
        :style="textStyle"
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

/* Only a line's stroke catches the pointer, so shapes underneath stay reachable. */
.pointer-events-stroke {
  pointer-events: stroke;
}

.annotation[data-shape='arrow'],
.annotation[data-shape='draw'] {
  pointer-events: none;
}

/* The box takes no pointer, but the handles that resize a stroke do. */
.annotation :deep(.vue-flow__resize-control) {
  pointer-events: all;
}
</style>
