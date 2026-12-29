<script setup lang="ts">
import { Circle, Diamond, Ellipsis, Eraser, Frame, Hand, Minus, MousePointer2, MoveUpRight, Pencil, Plus, RectangleHorizontal, Shapes, StickyNote, Type } from '@lucide/vue'
import { computed, ref, useTemplateRef, type Component } from 'vue'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import type { CardRef } from '~/studio/cards'
import type { DrawTool } from '~/studio/pageCommands'
import { SHORTCUTS } from '~/shell/shortcutCatalog'
import ToolButton from './ToolButton.vue'

// The list loads when Add first opens it, outside the Design route's initial JavaScript.
const AddList = lazyDialog('The list of parts', () => import('./AddList.vue'), { inline: true })

/**
 * The canvas's toolbar: Select and Hand, the drawing tools, and Add, which holds everything with a
 * type (components, cloud services and pipeline stages). It sits at the bottom of the window at every
 * size, with a word under each icon whose first letter is the tool's key. The tools used most have a
 * button; the others are in one menu, whose button shows the one in use. A phone has all of them there.
 */
const props = defineProps<{
  panMode: boolean
  /** What is being placed, if anything. */
  armed: string | null
  /** Why editing tools are unavailable, if they are. */
  editReason?: string
  /** A phone: few large buttons with captions, and menus that open upwards. */
  compact: boolean
  /** Why the canvas tools are unavailable, as in Outline view. */
  canvasReason?: string
  /** The drawing tool chosen, if any. */
  drawTool: DrawTool | null
  keepTool: boolean
}>()
const emit = defineEmits<{ tool: [tool: 'select' | 'pan'], place: [value: string], placeExisting: [card: CardRef], draw: [tool: DrawTool], keep: [] }>()

interface DrawEntry { tool: DrawTool, label: string, icon: Component }
const MAIN_TOOLS: readonly DrawEntry[] = [
  { tool: 'rectangle', label: 'Box', icon: RectangleHorizontal },
  { tool: 'arrow', label: 'Arrow', icon: MoveUpRight },
  { tool: 'text', label: 'Text', icon: Type },
  { tool: 'note', label: 'Note', icon: StickyNote },
  { tool: 'draw', label: 'Pen', icon: Pencil },
]
const MORE_TOOLS: readonly DrawEntry[] = [
  { tool: 'diamond', label: 'Diamond', icon: Diamond },
  { tool: 'ellipse', label: 'Oval', icon: Circle },
  { tool: 'line', label: 'Line', icon: Minus },
  { tool: 'frame', label: 'Frame', icon: Frame },
  { tool: 'eraser', label: 'Eraser', icon: Eraser },
]
/** The tools with a button of their own, and the ones in the menu. */
const buttons = computed(() => (props.compact ? [] : MAIN_TOOLS))
const menu = computed(() => (props.compact ? [...MAIN_TOOLS, ...MORE_TOOLS] : MORE_TOOLS))
const keyOf = (tool: DrawTool | 'select' | 'pan') => SHORTCUTS[`studio.tool-${tool}`].keys
const KEEP_KEY = SHORTCUTS['studio.keep-tool'].keys

/** The tool in use, when it is one of the menu's. */
const fromMenu = computed(() => menu.value.find(entry => entry.tool === props.drawTool))
const menuName = computed(() => (props.compact ? 'Draw' : 'More tools'))
const drawReason = computed(() => props.editReason ?? props.canvasReason)

const pickerOpen = ref(false)
const addHost = useTemplateRef<HTMLElement>('addHost')
/**
 * Closes the list. Focus leaves it at once rather than when its closing animation ends: until then a
 * key would still belong to the list, and the Enter that places the part would do nothing.
 */
function closePicker(): void {
  addHost.value?.querySelector('button')?.focus()
  pickerOpen.value = false
}
function choose(value: string): void {
  closePicker()
  emit('place', value)
}
function chooseExisting(card: CardRef): void {
  closePicker()
  emit('placeExisting', card)
}
</script>

<template>
  <div
    role="toolbar"
    aria-label="Canvas tools"
    aria-orientation="horizontal"
    class="canvas-group flex w-max items-center rounded-2xl float-surface p-1"
  >
    <ToolButton
      label="Select"
      caption="Select"
      :icon="MousePointer2"
      :shortcut="keyOf('select')"
      :pressed="!props.panMode && !props.armed && !props.drawTool"
      :disabled-reason="props.canvasReason"
      @click="emit('tool', 'select')"
    />
    <ToolButton
      label="Hand"
      caption="Hand"
      :icon="Hand"
      :shortcut="keyOf('pan')"
      :pressed="props.panMode"
      :disabled-reason="props.canvasReason"
      @click="emit('tool', 'pan')"
    />
    <span
      class="mx-1 h-8 w-px bg-line"
      aria-hidden="true"
    />
    <ToolButton
      v-for="entry in buttons"
      :key="entry.tool"
      :label="entry.label"
      :caption="entry.label"
      :icon="entry.icon"
      :shortcut="keyOf(entry.tool)"
      :pressed="props.drawTool === entry.tool"
      :kept="props.keepTool"
      :disabled-reason="drawReason"
      :data-draw-tool="entry.tool"
      @click="emit('draw', entry.tool)"
    />
    <!-- Not modal: the canvas takes the first stroke at once, while the menu is still fading out. -->
    <DropdownMenu :modal="false">
      <DropdownMenuTrigger as-child>
        <ToolButton
          :label="fromMenu ? `${menuName}: ${fromMenu.label}` : menuName"
          :caption="fromMenu?.label ?? (props.compact ? 'Draw' : 'More')"
          :icon="fromMenu?.icon ?? (props.compact ? Shapes : Ellipsis)"
          menu
          :pressed="!!fromMenu"
          :kept="props.keepTool"
          :disabled-reason="drawReason"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="center"
        :side-offset="12"
        class="w-64"
      >
        <DropdownMenuItem
          v-for="entry in menu"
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
          <DropdownMenuShortcut>{{ keyOf(entry.tool).toUpperCase() }}</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem
          :model-value="props.keepTool"
          @select="emit('keep')"
        >
          Keep the tool selected
          <DropdownMenuShortcut>{{ KEEP_KEY.toUpperCase() }}</DropdownMenuShortcut>
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <span
      class="mx-1 h-8 w-px bg-line"
      aria-hidden="true"
    />
    <Popover v-model:open="pickerOpen">
      <span
        ref="addHost"
        :class="{ 'is-armed': !!props.armed }"
      >
        <PopoverTrigger as-child>
          <ToolButton
            label="Add a component, service or stage"
            caption="Add"
            :icon="Plus"
            main
            shortcut="/"
            :expanded="pickerOpen"
            :disabled-reason="props.editReason"
          />
        </PopoverTrigger>
      </span>
      <PopoverContent
        side="top"
        align="center"
        :side-offset="12"
        :collision-padding="8"
        class="w-[min(21rem,calc(100vw-1rem))] p-2"
        aria-label="Add something"
        data-testid="add-list"
      >
        <AddList
          @choose="choose"
          @choose-existing="chooseExisting"
          @close="pickerOpen = false"
        />
      </PopoverContent>
    </Popover>
  </div>
</template>

<style scoped>
/* While something is being placed, Add shows it is in use. */
.is-armed :deep(.tool-button) {
  outline: 2px solid var(--color-mint);
  outline-offset: 2px;
}
</style>
