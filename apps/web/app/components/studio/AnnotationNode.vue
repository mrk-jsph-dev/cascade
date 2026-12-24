<script setup lang="ts">
import { NodeResizer, type NodeProps, type OnResizeEnd } from '@xyflow/vue'
import { computed, inject, nextTick, ref, useId, watch } from 'vue'
import { useStudioContext } from '~/composables/useStudio'
import { annotationColor, COLOR_CLASSES } from '~/studio/colors'
import { fontStyle, STROKE_DASH, STROKE_PX } from '~/studio/styles'
import { EDIT_ANNOTATION, MIN_ANNOTATION_SIZE, resizeAnnotation, setAnnotationText } from '~/studio/pageCommands'
import type { AnnotationFlowNode } from '~/studio/projection'
import { labelAnchor } from '~/utils/edgeLabel'
import { roundedPath } from '~/utils/roundedPath'

/**
 * A visual-only shape on a page: rectangle, ellipse, diamond, free text, sticky note or arrow.
 * None of them is part of the model: they are not validated, simulated or planned (an included
 * note is quoted in the plan as an unverified designer note). Double-click (or Enter while it is
 * focused) edits the text in place; a selected box shape shows resize handles. Arrows are drawn
 * like connections: their points (relative to the node's box) as a path with rounded bends, a thin
 * line, the same closed arrowhead and their text as a pill label on the longest straight leg;
 * double-click edits the label in place. The
 * style (background, text color and size, weight, alignment, line pattern and weight, arrowheads)
 * uses named palette colors and size steps only.
 */
const props = defineProps<NodeProps<AnnotationFlowNode>>()
const studio = useStudioContext()

const annotation = computed(() => props.data.annotation)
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
 * Stroke and arrowhead colors. An arrow with no color of its own uses the connections' line color,
 * and a selected arrow turns mint as a selected connection does.
 */
const arrowStroke = computed(() => (props.selected ? 'stroke-mint' : annotation.value.color ? color.value.stroke : 'stroke-line-strong'))
const arrowHead = computed(() => (props.selected ? 'text-mint' : annotation.value.color ? color.value.text : 'text-line-strong'))
/** Line weight: the connections' 1.5 px (2 px selected) unless a weight is chosen. */
const arrowWidth = computed(() => (lineWidth.value ?? 1.5) + (props.selected ? 0.5 : 0))

const editing = ref(false)
const draft = ref('')
const field = ref<HTMLTextAreaElement>()
const labelField = ref<HTMLInputElement>()
const textId = useId()

async function startEditing(): Promise<void> {
  if (!studio.editable.value) return
  draft.value = annotation.value.text
  editing.value = true
  await nextTick()
  const target = annotation.value.shape === 'arrow' ? labelField.value : field.value
  target?.focus()
  target?.select()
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

/** The arrow's path, with rounded bends. */
const arrowPath = computed(() => roundedPath(props.data.points ?? []))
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
        :d="arrowPath"
        fill="none"
        :stroke-width="arrowWidth"
        :stroke-dasharray="lineDash"
        stroke-linecap="round"
        stroke-linejoin="round"
        :class="arrowStroke"
        :marker-end="heads === 'none' ? undefined : `url(#${markerId})`"
        :marker-start="heads === 'both' ? `url(#${markerId})` : undefined"
      />
      <!-- A wide transparent stroke, so the thin arrow is easy to pick. -->
      <path
        :d="arrowPath"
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
        @blur="finishEditing(true)"
        @keydown.escape.stop.prevent="finishEditing(false)"
        @keydown.enter.prevent="finishEditing(true)"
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

/* Only the arrow's stroke catches the pointer, so shapes underneath stay reachable. */
.pointer-events-stroke {
  pointer-events: stroke;
}

.annotation[data-shape='arrow'] {
  pointer-events: none;
}
</style>
