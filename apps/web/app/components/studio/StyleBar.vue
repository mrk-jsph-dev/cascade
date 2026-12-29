<script setup lang="ts">
import type { Annotation, ColorToken, FontFamily, ShapeStyle } from '@cascade/model'
import { AlignCenter, AlignLeft, AlignRight, ArrowLeftRight, Bold, Italic, Minus, MoveRight, Type } from '@lucide/vue'
import { computed, h, ref, useId, watch, type Component, type FunctionalComponent, useTemplateRef } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { annotationColor, COLOR_CLASSES, COLOR_OPTIONS } from '~/studio/colors'
import { useCatalog } from '~/composables/useCatalog'
import { cardsOf } from '~/studio/cardIds'
import { serviceColor } from '~/studio/cloudServices'
import type { Command } from '~/studio/commands'
import { STAGE_COLOR } from '~/studio/pipelineStages'
import { nodeColor } from '~/studio/projection'
import { setAnnotationText } from '~/studio/pageCommands'
import { clampFontSize, FONT_FAMILY_CSS, FONT_SIZE_PRESETS, MAX_FONT_PX, MIN_FONT_PX, STROKE_DASH, STROKE_PX } from '~/studio/styles'
import { CANVAS_WIDE_QUERY } from '~/utils/canvasLayout'
import type { Swatch } from './StyleSwatches.vue'
import { setGroupStyle, setAnnotationColor, setAnnotationStyle, setCardColor, setCardLabelStyle } from '~/studio/lookCommands'

/**
 * The style controls of the selection panel: how the selected cards (components, services and stages), group, shapes, notes, text and arrows are drawn.
 * Three panels open from it, each showing only what applies to the selection: Color (every color
 * in one place: outline or card color, a background for shapes and groups, and the text color, as
 * swatch grids), Text (typeface, size as presets or any whole pixel value, and alignment) and Line
 * (pattern, weight and arrowheads, drawn as previews, and a single arrow's label). Bold and italic are toggles on the bar. Colors are the named palette, each
 * with its name, so color is never the only cue; text colors are the palette's strong tints,
 * which meet 4.5:1 on the canvas and on every soft fill. Each change is one undo step.
 */
const studio = useStudioContext()
const doc = useStudioDocument()

const annotations = computed<Annotation[]>(() => {
  const ids = new Set(studio.selection.value.annotationIds ?? [])
  return (studio.page.value?.annotations ?? []).filter(a => ids.has(a.id))
})
const { catalog } = useCatalog()
/** The selected cards, with the color each kind has when nobody chose one. */
const cards = computed(() => cardsOf(studio.selection.value).flatMap((card) => {
  const { nodes, design: { delivery } } = doc.value
  if (card.kind === 'component') {
    const node = nodes.find(n => n.id === card.id)
    return node ? [{ card, color: node.color, style: node.style, fallback: nodeColor({ ...node, color: undefined }) }] : []
  }
  if (card.kind === 'service') {
    const service = delivery.services.find(s => s.id === card.id)
    return service ? [{ card, color: service.color, style: service.style, fallback: serviceColor({ ...service, color: undefined }, catalog.value) }] : []
  }
  const stage = delivery.pipeline.stages.find(s => s.id === card.id)
  return stage ? [{ card, color: stage.color, style: stage.style, fallback: STAGE_COLOR[stage.kind] }] : []
}))
const group = computed(() => doc.value.groups.find(g => g.id === studio.selection.value.groupId))
const hasArrow = computed(() => annotations.value.some(a => a.shape === 'arrow'))
/** The one selected arrow, whose label the Line panel edits (double-click on the canvas does too). */
const singleArrow = computed(() => (annotations.value.length === 1 && annotations.value[0]!.shape === 'arrow' ? annotations.value[0] : undefined))
const labelFieldId = useId()
function setLabel(text: string): void {
  const pageId = studio.pageId.value
  const arrow = singleArrow.value
  if (pageId && arrow && text !== arrow.text) studio.execute(setAnnotationText(pageId, arrow.id, text.slice(0, 1000)))
}
const hasStroke = computed(() => annotations.value.some(a => a.shape === 'draw'))
const hasBox = computed(() => annotations.value.some(a => !a.points && a.shape !== 'text') || !!group.value)
/** A line has text only once it has a label. */
const hasText = computed(() => annotations.value.some(a => a.shape !== 'draw' && (a.shape !== 'arrow' || a.text !== '')) || !!group.value)
/**
 * A text box's own color is its text color, so a selection of text boxes alone shows one "Color"
 * row; any other shape shows its outline color and, below it, its text color.
 */
const onlyTextBoxes = computed(() => annotations.value.length > 0 && !group.value && cards.value.length === 0
  && annotations.value.every(a => a.shape === 'text'))
const firstColorLabel = computed(() => cards.value.length && !annotations.value.length ? 'Card color' : onlyTextBoxes.value || !hasBox.value ? 'Color' : 'Outline')
const visible = computed(() => studio.editable.value && (annotations.value.length > 0 || cards.value.length > 0 || !!group.value))

/** The first selected item's style, for the current values shown. */
const current = computed<ShapeStyle>(() => annotations.value[0]?.style ?? group.value?.style ?? cards.value[0]?.style ?? {})
/**
 * The color shown as chosen. A text box draws its text color when it has one, so for text boxes
 * that is the color in use and the one shown.
 */
const currentColor = computed(() => {
  const first = annotations.value[0]
  const textColor = first?.shape === 'text' ? first.style?.textColor : undefined
  return textColor ?? first?.color ?? cards.value[0]?.color ?? 'default'
})

function run(label: string, commands: Command[]): void {
  if (commands.length === 0) return
  studio.execute(commands.length === 1 ? commands[0]! : { label, apply: d => commands.reduce((acc, c) => c.apply(acc), d) })
}

type Change = { [K in keyof ShapeStyle]?: ShapeStyle[K] | null }

/**
 * Applies a style change to everything selected that it fits. `nameChange` replaces it for group
 * and component names, whose defaults differ from other text (see toggleBold).
 */
function apply(change: Change, nameChange: Change = change): void {
  const pageId = studio.pageId.value
  const commands: Command[] = []
  if (pageId && annotations.value.length) commands.push(setAnnotationStyle(pageId, annotations.value.map(a => a.id), change))
  if (group.value) commands.push(setGroupStyle(group.value.id, { ...nameChange, arrowheads: undefined }))
  const { fontSize, fontFamily, bold, italic } = nameChange
  if (cards.value.length && (fontSize !== undefined || fontFamily !== undefined || bold !== undefined || italic !== undefined)) {
    commands.push(setCardLabelStyle(cards.value.map(c => c.card), { fontSize, fontFamily, bold, italic }))
  }
  run('Change style', commands)
}

function setColor(value: string): void {
  const color = value === 'default' ? undefined : value as ColorToken
  const pageId = studio.pageId.value
  // A text box's text color is drawn over its color, so a text color left from before is cleared
  // too, in the same step; otherwise the color chosen here would not show.
  const tinted = annotations.value.filter(a => a.shape === 'text' && a.style?.textColor).map(a => a.id)
  run('Change color', [
    ...(pageId ? annotations.value.map(a => setAnnotationColor(pageId, a.id, color)) : []),
    ...(pageId && tinted.length ? [setAnnotationStyle(pageId, tinted, { textColor: null })] : []),
    ...(cards.value.length ? [setCardColor(cards.value.map(c => c.card), color)] : []),
  ])
}

const bar = useTemplateRef<HTMLElement>('bar')
const wide = useMediaQuery(CANVAS_WIDE_QUERY)
/**
 * Left of the whole bar rather than of the button, past the panel's 12 px padding, so neither the
 * panel nor what is being styled is covered. On a phone it opens above its button.
 */
const placement = computed(() => (wide.value
  ? { side: 'left' as const, align: 'start' as const, sideOffset: 24, collisionPadding: 12, reference: bar.value ?? undefined }
  : { side: 'top' as const, align: 'start' as const, sideOffset: 12, collisionPadding: 12 }))

const label = (value: string) => COLOR_OPTIONS.find(o => o.value === value)?.label ?? 'Default'
const palette: Swatch[] = COLOR_OPTIONS.map(o => ({ value: o.value, label: o.label, swatch: COLOR_CLASSES[o.value].swatch }))
/** Default shows, faded, the color used when there is none of its own. */
const defaultSwatch = computed<Swatch>(() => {
  const shape = annotations.value[0]?.shape
  const fallback = shape ? annotationColor(shape, undefined) : cards.value[0]?.fallback ?? 'slate'
  return { value: 'default', label: 'Default', swatch: `${COLOR_CLASSES[fallback].swatch} opacity-40` }
})
const lineSwatches = computed(() => [defaultSwatch.value, ...palette])
// Soft fills are pale by design (text stays readable on them), so each swatch gets a faint
// outline to stand apart from the panel.
const fillSwatches = computed<Swatch[]>(() => [
  { value: 'default', label: 'Default', swatch: 'bg-elevated ring-1 ring-line ring-inset', pale: true },
  { value: 'none', label: 'None (transparent)' },
  ...COLOR_OPTIONS.map(o => ({ value: o.value, label: o.label, swatch: `${COLOR_CLASSES[o.value].fill} ring-1 ring-line ring-inset`, pale: true })),
])
const textSwatches = computed(() => [{ value: 'default', label: 'Default', swatch: 'bg-text opacity-40' }, ...palette])

/** The bar's color button shows the current color as a dot (a faded one for the default). */
const ColorDot: FunctionalComponent = () => {
  const value = currentColor.value
  const swatch = value === 'default' ? defaultSwatch.value.swatch : COLOR_CLASSES[value].swatch
  return h('span', { class: ['size-4 rounded-[4px] ring-1 ring-control-border ring-offset-1 ring-offset-panel', swatch] })
}

const FAMILIES: ReadonlyArray<{ value: FontFamily, label: string }> = [
  { value: 'sans', label: 'Sans' }, { value: 'serif', label: 'Serif' }, { value: 'mono', label: 'Mono' },
]
const family = computed<FontFamily>(() => current.value.fontFamily ?? 'sans')
// Sans is the default typeface, so choosing it stores nothing.
const setFamily = (value: FontFamily) => apply({ fontFamily: value === 'sans' ? null : value })

const sizeOptions = FONT_SIZE_PRESETS.map(px => ({ value: String(px), label: `${px} pixels` }))
const sizeDraft = ref('')
const sizeValue = computed(() => current.value.fontSize)
// A half-typed size belongs to the selection it was typed for.
watch(() => studio.selection.value, () => {
  sizeDraft.value = ''
})
const sizeFieldId = useId()
const sizeRangeId = useId()
function commitSize(raw: string): void {
  const text = raw.trim()
  if (text === '') {
    if (sizeValue.value !== undefined) apply({ fontSize: null })
    return
  }
  const px = clampFontSize(Number(text))
  sizeDraft.value = px === undefined ? '' : String(px)
  if (px !== undefined && px !== sizeValue.value) apply({ fontSize: px })
}

const ALIGNS = [
  { value: 'left', label: 'Left', icon: AlignLeft }, { value: 'center', label: 'Centre', icon: AlignCenter }, { value: 'right', label: 'Right', icon: AlignRight },
] as const
const STROKES = [
  { value: 'solid', label: 'Solid' }, { value: 'dashed', label: 'Dashed' }, { value: 'dotted', label: 'Dotted' },
] as const
const WIDTHS = [
  { value: 'thin', label: 'Thin' }, { value: 'medium', label: 'Medium' }, { value: 'thick', label: 'Thick' },
] as const
const HEADS = [
  { value: 'none', label: 'None (a line)', icon: Minus }, { value: 'end', label: 'At the end', icon: MoveRight }, { value: 'both', label: 'At both ends', icon: ArrowLeftRight },
] as const
const icon = (list: ReadonlyArray<{ value: string, icon: Component }>, value: string) => list.find(o => o.value === value)!.icon

/** How the first selected item is drawn when nobody chose a line, so that the choice in use is always marked. Arrows are between two widths. */
const lineDefault = computed(() => {
  const shape = annotations.value[0]?.shape
  return {
    stroke: shape ? 'solid' as const : 'dashed' as const,
    width: shape === undefined || shape === 'note' ? 'thin' as const : shape === 'arrow' ? undefined : 'medium' as const,
  }
})

const toggled = (key: 'bold' | 'italic') => current.value[key] === true
/**
 * Group and component names are bold by default and other text is not, so Bold shows the weight
 * drawn and each target stores only what differs from its default: false for a lighter name, true
 * for bold text. Back at the default, the property is removed.
 */
const boldByDefault = computed(() => annotations.value.length === 0 && (!!group.value || cards.value.length > 0))
const boldShown = computed(() => current.value.bold ?? boldByDefault.value)
function toggleBold(): void {
  const on = !boldShown.value
  apply({ bold: on ? true : null }, { bold: on ? null : false })
}
const textSummary = computed(() => `${sizeValue.value ? `${sizeValue.value} px` : 'default size'}, ${FAMILIES.find(f => f.value === family.value)!.label}`)
</script>

<template>
  <div
    v-if="visible"
    ref="bar"
    role="toolbar"
    aria-label="Style"
    class="flex max-w-full items-center gap-0.5"
    data-testid="style-bar"
  >
    <!-- Every color lives in this one panel: outline (or card), background, then text. -->
    <Popover v-if="annotations.length || cards.length || hasBox || hasText">
      <PopoverTrigger as-child>
        <IconButton
          :label="`Color: ${currentColor === 'default' ? 'default' : label(currentColor)}`"
          :icon="ColorDot"
        />
      </PopoverTrigger>
      <PopoverContent
        class="grid w-auto gap-4 p-3"
        v-bind="placement"
        data-testid="style-color"
      >
        <StyleSwatches
          v-if="annotations.length || cards.length"
          :label="firstColorLabel"
          :value="currentColor"
          :options="lineSwatches"
          @commit="setColor"
        />
        <StyleSwatches
          v-if="hasBox"
          label="Background"
          :value="current.fill ?? 'default'"
          :options="fillSwatches"
          @commit="v => apply({ fill: v === 'default' ? null : v as ShapeStyle['fill'] })"
        />
        <StyleSwatches
          v-if="hasText && !onlyTextBoxes"
          label="Text color"
          :value="current.textColor ?? 'default'"
          :options="textSwatches"
          @commit="v => apply({ textColor: v === 'default' ? null : v as ColorToken })"
        />
      </PopoverContent>
    </Popover>

    <Popover v-if="hasText || cards.length">
      <PopoverTrigger as-child>
        <IconButton
          :label="`Text: ${textSummary}`"
          :icon="Type"
        />
      </PopoverTrigger>
      <PopoverContent
        class="grid w-64 gap-4 p-3"
        v-bind="placement"
        data-testid="style-text"
      >
        <StyleSegments
          label="Font"
          :value="family"
          :options="FAMILIES"
          @commit="setFamily"
        >
          <template #option="{ value, label: name }">
            <span
              class="text-base leading-none"
              :style="{ fontFamily: FONT_FAMILY_CSS[value] }"
            >Aa</span>
            <span class="mt-0.5 text-2xs leading-none">{{ name }}</span>
          </template>
        </StyleSegments>
        <div class="grid gap-2">
          <StyleSegments
            label="Size"
            :value="sizeValue === undefined ? undefined : String(sizeValue)"
            :options="sizeOptions"
            @commit="v => apply({ fontSize: Number(v) })"
          >
            <template #option="{ value }">
              <span class="tabular-nums">{{ value }}</span>
            </template>
          </StyleSegments>
          <div class="flex items-center gap-2">
            <label
              :for="sizeFieldId"
              class="text-xs text-text-muted"
            >Custom</label>
            <div class="relative flex-1">
              <input
                :id="sizeFieldId"
                :value="sizeDraft || sizeValue || ''"
                type="number"
                inputmode="numeric"
                :min="MIN_FONT_PX"
                :max="MAX_FONT_PX"
                step="1"
                placeholder="Auto"
                :aria-describedby="sizeRangeId"
                class="h-8 w-full rounded-md border border-control-border bg-panel pr-8 pl-2 text-sm text-text tabular-nums focus-visible:outline-2 focus-visible:outline-focus"
                @input="sizeDraft = ($event.target as HTMLInputElement).value"
                @change="commitSize(($event.target as HTMLInputElement).value)"
                @keydown.enter.prevent="commitSize(($event.target as HTMLInputElement).value)"
              >
              <span
                class="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-xs text-text-muted"
                aria-hidden="true"
              >px</span>
            </div>
          </div>
          <p
            :id="sizeRangeId"
            class="text-2xs text-text-muted"
          >
            Any whole size from {{ MIN_FONT_PX }} to {{ MAX_FONT_PX }} px. Empty for the default.
          </p>
        </div>
        <StyleSegments
          v-if="hasText"
          label="Align"
          :value="current.align"
          :options="ALIGNS"
          @commit="v => apply({ align: v })"
        >
          <template #option="{ value }">
            <component
              :is="icon(ALIGNS, value)"
              class="size-4"
            />
          </template>
        </StyleSegments>
      </PopoverContent>
    </Popover>

    <IconButton
      v-if="hasText || cards.length"
      label="Bold"
      :icon="Bold"
      :pressed="boldShown"
      @click="toggleBold"
    />
    <IconButton
      v-if="hasText || cards.length"
      label="Italic"
      :icon="Italic"
      :pressed="toggled('italic')"
      @click="apply({ italic: toggled('italic') ? null : true })"
    />

    <Popover v-if="hasBox || hasArrow || hasStroke">
      <PopoverTrigger as-child>
        <IconButton
          :label="`Line: ${current.stroke ?? lineDefault.stroke}, ${current.strokeWidth ?? lineDefault.width}${hasArrow ? `, arrowheads ${current.arrowheads ?? 'end'}` : ''}`"
          :icon="hasArrow ? (current.arrowheads === 'both' ? ArrowLeftRight : current.arrowheads === 'none' ? Minus : MoveRight) : Minus"
        />
      </PopoverTrigger>
      <PopoverContent
        class="grid w-64 gap-4 p-3"
        v-bind="placement"
        data-testid="style-line"
      >
        <StyleSegments
          label="Line style"
          :value="current.stroke ?? lineDefault.stroke"
          :options="STROKES"
          @commit="v => apply({ stroke: v === lineDefault.stroke ? null : v })"
        >
          <template #option="{ value }">
            <svg
              width="40"
              height="8"
              class="stroke-current"
            >
              <line
                x1="2"
                y1="4"
                x2="38"
                y2="4"
                stroke-width="2"
                stroke-linecap="round"
                :stroke-dasharray="STROKE_DASH[value]"
              />
            </svg>
          </template>
        </StyleSegments>
        <StyleSegments
          label="Line width"
          :value="current.strokeWidth ?? lineDefault.width"
          :options="WIDTHS"
          @commit="v => apply({ strokeWidth: v })"
        >
          <template #option="{ value }">
            <svg
              width="40"
              height="10"
              class="stroke-current"
            >
              <line
                x1="3"
                y1="5"
                x2="37"
                y2="5"
                :stroke-width="STROKE_PX[value]"
                stroke-linecap="round"
              />
            </svg>
          </template>
        </StyleSegments>
        <StyleSegments
          v-if="hasArrow"
          label="Arrowheads"
          :value="current.arrowheads ?? 'end'"
          :options="HEADS"
          @commit="v => apply({ arrowheads: v === 'end' ? null : v })"
        >
          <template #option="{ value }">
            <component
              :is="icon(HEADS, value)"
              class="size-4"
            />
          </template>
        </StyleSegments>
        <div
          v-if="singleArrow"
          class="grid gap-1"
        >
          <label
            :for="labelFieldId"
            class="text-xs font-semibold text-text"
          >Label</label>
          <input
            :id="labelFieldId"
            :value="singleArrow.text"
            maxlength="1000"
            placeholder="What the arrow means"
            class="h-8 rounded-md border border-control-border bg-canvas px-2 text-sm text-text outline-none focus-visible:border-mint"
            @change="setLabel(($event.target as HTMLInputElement).value)"
            @keydown.enter="setLabel(($event.target as HTMLInputElement).value)"
          >
        </div>
      </PopoverContent>
    </Popover>
  </div>
</template>
