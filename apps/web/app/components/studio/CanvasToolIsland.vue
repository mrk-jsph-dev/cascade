<script setup lang="ts">
import { ArrowRight, Circle, Diamond, Frame, Hand, MousePointer2, MoveUpRight, Pencil, Plus, RectangleHorizontal, StickyNote, Type } from '@lucide/vue'
import { computed, ref, watch, type Component } from 'vue'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import { formatKeys, isApplePlatform } from '~/composables/useShortcuts'
import type { CardPage } from '~/composables/useCardPages'
import type { DrawTool } from '~/studio/pageCommands'
import RailButton from './RailButton.vue'

// The picker loads when Add first opens it, outside the Design route's initial JavaScript.
const ComponentPicker = lazyDialog('The component list', () => import('./ComponentPicker.vue'), { inline: true })

/**
 * The Design canvas's build rail: a vertical toolbar at the left edge of the canvas, each tool an
 * icon with a one-word caption, grouped in the order of the work:
 * - Add (the component picker opens beside it) and Connect;
 * - Select and Pan;
 * - the sketch tools: Frame, Shapes (a menu of rectangle, ellipse, diamond and arrow, showing the
 *   last one chosen), Text and Note.
 * On a phone the same tools form a row above the bottom bar, where the thumb is: Add, Connect,
 * Select, Pan and Sketch, one menu for every drawing tool; menus there open upwards. Every tool keeps its key (V, H, C, F, R, A, T, N, 1–7 and `/`), shown in the
 * tooltips. On a planning page only shapes and notes can be added, so the component tools are
 * disabled with that reason.
 */
const props = defineProps<{
  panMode: boolean
  connectMode: boolean
  /** The kind armed for placement, if any. */
  armed: string | null
  /** Why editing tools are unavailable, if they are. */
  editReason?: string
  /** A phone: a row at the bottom rather than a rail at the left. */
  compact: boolean
  /** Why the canvas tools (Select, Pan, Connect) are unavailable, as in Outline view. */
  canvasReason?: string
  /** The drawing tool chosen, if any. */
  drawTool: DrawTool | null
  /** Why components cannot be placed on the page shown (a planning page), if so. */
  componentReason?: string
  /** A page whose cards are not components: Add lists what it holds instead. */
  cardPage?: Pick<CardPage, 'picker' | 'tools'>
}>()
const emit = defineEmits<{ tool: [tool: 'select' | 'pan' | 'connect'], place: [kind: string], placeExisting: [id: string], more: [opener: Element | null], draw: [tool: DrawTool] }>()

interface DrawEntry { tool: DrawTool, label: string, icon: Component, key?: string }
const DRAW_TOOLS: readonly DrawEntry[] = [
  { tool: 'frame', label: 'Frame: group components', icon: Frame, key: 'f' },
  { tool: 'rectangle', label: 'Rectangle', icon: RectangleHorizontal, key: 'r' },
  { tool: 'ellipse', label: 'Ellipse', icon: Circle, key: 'o' },
  { tool: 'diamond', label: 'Diamond', icon: Diamond, key: 'd' },
  { tool: 'arrow', label: 'Arrow', icon: MoveUpRight, key: 'a' },
  { tool: 'text', label: 'Text', icon: Type, key: 't' },
  { tool: 'note', label: 'Sticky note', icon: StickyNote, key: 'n' },
]
const byTool = (tool: DrawTool) => DRAW_TOOLS.find(entry => entry.tool === tool)!
const FRAME = byTool('frame')
const TEXT = byTool('text')
const NOTE = byTool('note')
/** The Shapes menu on the rail. */
const SHAPES: readonly DrawEntry[] = ['rectangle', 'ellipse', 'diamond', 'arrow'].map(tool => byTool(tool as DrawTool))
/** On a phone one Sketch menu holds every drawing tool; separators go before these entries. */
const GROUP_STARTS = new Set<DrawTool>(['rectangle', 'arrow'])

/** Menus and tooltips open beside the rail, or above the phone's row. */
const side = computed(() => (props.compact ? 'top' : 'right'))

/** The Shapes button shows the shape chosen last, the rectangle at first. */
const lastShape = ref<DrawEntry>(SHAPES[0]!)
watch(() => props.drawTool, (tool) => {
  const shape = SHAPES.find(entry => entry.tool === tool)
  if (shape) lastShape.value = shape
})
const shapeActive = computed(() => SHAPES.some(entry => entry.tool === props.drawTool))
const activeDraw = computed(() => DRAW_TOOLS.find(entry => entry.tool === props.drawTool))

const drawReason = (tool: DrawTool) => props.editReason ?? props.canvasReason ?? (tool === 'frame' ? props.componentReason : undefined)
const keysOf = (key?: string) => (key ? formatKeys(key).join(isApplePlatform() ? '' : '+') : '')

/** The component picker's popover; it closes once a kind is chosen or the library is opened. */
const pickerOpen = ref(false)
const pickerButton = ref<HTMLElement>()
let toLibrary = false

/** Closing for the library leaves focus to it; otherwise focus returns to Add component. */
function onCloseAutoFocus(event: Event): void {
  if (toLibrary) event.preventDefault()
  toLibrary = false
}

function chooseKind(kind: string): void {
  pickerOpen.value = false
  emit('place', kind)
}

function chooseExisting(id: string): void {
  pickerOpen.value = false
  emit('placeExisting', id)
}

const frameLabel = computed(() => props.cardPage?.tools.frame ?? FRAME.label)

function openLibrary(): void {
  toLibrary = true
  pickerOpen.value = false
  emit('more', pickerButton.value?.querySelector('button') ?? null)
}
</script>

<template>
  <div
    role="toolbar"
    aria-label="Canvas tools"
    :aria-orientation="props.compact ? 'horizontal' : 'vertical'"
    class="canvas-group flex items-center gap-0.5 rounded-2xl float-surface p-1"
    :class="props.compact ? 'flex-row' : 'flex-col'"
  >
    <Popover v-model:open="pickerOpen">
      <span
        ref="pickerButton"
        :class="{ 'is-armed': !!props.armed }"
      >
        <PopoverTrigger as-child>
          <RailButton
            :label="props.cardPage?.tools.add ?? 'Add component'"
            caption="Add"
            :icon="Plus"
            shortcut="/"
            :tooltip-side="side"
            :expanded="pickerOpen"
            :disabled-reason="props.editReason ?? props.componentReason"
          />
        </PopoverTrigger>
      </span>
      <PopoverContent
        :side="side"
        :align="props.compact ? 'center' : 'start'"
        :side-offset="12"
        :collision-padding="8"
        class="w-auto p-2"
        :aria-label="props.cardPage?.tools.picker ?? 'Add a component'"
        @close-auto-focus="onCloseAutoFocus"
      >
        <div
          v-if="props.cardPage"
          class="w-[min(20rem,calc(100vw-2rem))]"
          :data-testid="props.cardPage.tools.pickerId"
        >
          <component
            :is="props.cardPage.picker"
            existing
            @choose="chooseKind"
            @choose-existing="chooseExisting"
          />
        </div>
        <ComponentPicker
          v-else
          @choose="chooseKind"
          @library="openLibrary"
        />
      </PopoverContent>
    </Popover>
    <RailButton
      label="Connect mode"
      caption="Connect"
      :icon="ArrowRight"
      shortcut="c"
      :tooltip-side="side"
      :pressed="props.connectMode"
      :disabled-reason="props.editReason ?? props.canvasReason ?? props.componentReason"
      @click="emit('tool', 'connect')"
    />
    <span
      class="rail-divider bg-line"
      aria-hidden="true"
    />
    <RailButton
      label="Select"
      caption="Select"
      :icon="MousePointer2"
      shortcut="v"
      :tooltip-side="side"
      :pressed="!props.panMode && !props.connectMode && !props.armed && !props.drawTool"
      :disabled-reason="props.canvasReason"
      @click="emit('tool', 'select')"
    />
    <RailButton
      label="Pan"
      caption="Pan"
      :icon="Hand"
      shortcut="h"
      :tooltip-side="side"
      :pressed="props.panMode"
      :disabled-reason="props.canvasReason"
      @click="emit('tool', 'pan')"
    />
    <span
      class="rail-divider bg-line"
      aria-hidden="true"
    />

    <template v-if="!props.compact">
      <RailButton
        :label="frameLabel"
        caption="Frame"
        :icon="FRAME.icon"
        :shortcut="FRAME.key"
        tooltip-side="right"
        :pressed="props.drawTool === 'frame'"
        :disabled-reason="drawReason('frame')"
        data-draw-tool="frame"
        @click="emit('draw', 'frame')"
      />
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <RailButton
            :label="`Shapes: ${lastShape.label}`"
            caption="Shapes"
            :icon="lastShape.icon"
            tooltip-side="right"
            menu
            :pressed="shapeActive"
            :disabled-reason="props.editReason ?? props.canvasReason"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side="right"
          align="start"
          :side-offset="12"
          class="w-48"
        >
          <DropdownMenuItem
            v-for="entry in SHAPES"
            :key="entry.tool"
            :data-draw-tool="entry.tool"
            :class="{ 'text-mint': props.drawTool === entry.tool }"
            @select="emit('draw', entry.tool)"
          >
            <component
              :is="entry.icon"
              aria-hidden="true"
            />
            {{ entry.label }}
            <DropdownMenuShortcut v-if="entry.key">
              {{ keysOf(entry.key) }}
            </DropdownMenuShortcut>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <RailButton
        v-for="entry in [TEXT, NOTE]"
        :key="entry.tool"
        :label="entry.label"
        :caption="entry.tool === 'note' ? 'Note' : 'Text'"
        :icon="entry.icon"
        :shortcut="entry.key"
        tooltip-side="right"
        :pressed="props.drawTool === entry.tool"
        :disabled-reason="drawReason(entry.tool)"
        :data-draw-tool="entry.tool"
        @click="emit('draw', entry.tool)"
      />
    </template>
    <DropdownMenu v-else>
      <DropdownMenuTrigger as-child>
        <RailButton
          :label="activeDraw ? `Sketch tools: ${activeDraw.label}` : 'Sketch tools'"
          caption="Sketch"
          :icon="activeDraw?.icon ?? Pencil"
          tooltip-side="top"
          menu
          :pressed="!!props.drawTool"
          :disabled-reason="props.editReason ?? props.canvasReason"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="end"
        :side-offset="12"
        class="w-56"
      >
        <template
          v-for="entry in DRAW_TOOLS"
          :key="entry.tool"
        >
          <DropdownMenuSeparator v-if="GROUP_STARTS.has(entry.tool)" />
          <DropdownMenuItem
            :disabled="!!drawReason(entry.tool)"
            :data-draw-tool="entry.tool"
            :class="{ 'text-mint': props.drawTool === entry.tool }"
            @select="emit('draw', entry.tool)"
          >
            <component
              :is="entry.icon"
              aria-hidden="true"
            />
            <MenuItemText :reason="drawReason(entry.tool)">
              {{ entry.tool === 'frame' ? frameLabel : entry.label }}
            </MenuItemText>
            <DropdownMenuShortcut v-if="entry.key">
              {{ keysOf(entry.key) }}
            </DropdownMenuShortcut>
          </DropdownMenuItem>
        </template>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
</template>

<style scoped>
/* A divider across the rail, or between the groups of the phone's row. */
.rail-divider {
  width: 1.75rem;
  height: 1px;
  margin: 0.125rem 0;
}

.flex-row > .rail-divider {
  width: 1px;
  height: 1.75rem;
  margin: 0 0.125rem;
}

/* While a component kind is armed for placement, Add shows it is in use. */
.is-armed :deep(.rail-button) {
  background-color: var(--color-mint-soft);
  color: var(--color-mint);
}
</style>
