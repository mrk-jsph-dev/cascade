<script setup lang="ts">
import type { Node } from '@cascade/model'
import { Cable, ChevronRight, Copy, Cpu, Group, ListChecks, Palette, Pencil, Trash2 } from '@lucide/vue'
import { computed } from 'vue'
import type { ComponentTone } from '~/components/common/ComponentTile.vue'
import { Button } from '~/components/ui/button'
import { useStudioDocument } from '~/composables/useStudio'
import { requirementsUnavailableReason, technologyUnavailableReason, type SelectionAction } from '~/studio/actionBar'
import { sameScope } from '~/studio/designLabels'
import { NODE_KIND_INFO } from '~/studio/nodeKinds'

/**
 * The selected component's essentials, in a compact card at the canvas's left: what it is, its
 * technology and connections, and one row of icon actions, each named by its label and tooltip. Everything else
 * is one step further, in the sidebar's Details (All details). It shows only while one component
 * is selected, so an idle canvas carries no properties at all.
 * Each emitted action carries the click, so the page can return focus to the button that opened a
 * panel: WebKit does not focus a button on click.
 *
 * The action row wraps where touch-sized buttons do not fit on one line, rather than widening the card.
 *
 * `styleButton` adds Style, for phones: there the panel and the style bar do not both fit above the
 * tool row, so the bar takes the panel's place until the selection changes.
 */
const props = defineProps<{ node: Node, styleButton?: boolean }>()
const emit = defineEmits<{ action: [action: SelectionAction, event: MouseEvent], details: [event: MouseEvent], style: [] }>()
const doc = useStudioDocument()

const info = computed(() => NODE_KIND_INFO[props.node.kind])
const technology = computed(() => {
  const scope = { level: 'component' as const, targetId: props.node.id }
  const items = doc.value.design.technologies.filter(t => sameScope(t.scope, scope))
  const chosen = items.filter(t => t.choice !== undefined).length
  if (items.length === 0) return 'Not chosen yet'
  return chosen === items.length ? `${chosen} chosen` : `${chosen} of ${items.length} chosen`
})
const connections = computed(() => {
  const outgoing = doc.value.edges.filter(edge => edge.source.nodeId === props.node.id).length
  const incoming = doc.value.edges.filter(edge => edge.target.nodeId === props.node.id).length
  if (outgoing + incoming === 0) return 'None yet'
  return [outgoing ? `${outgoing} out` : '', incoming ? `${incoming} in` : ''].filter(Boolean).join(' · ')
})
const technologyReason = computed(() => technologyUnavailableReason(props.node))
const requirementsReason = computed(() => requirementsUnavailableReason(props.node))
const TONE_CLASS: Record<ComponentTone, string> = { compute: 'text-mint', messaging: 'text-messaging', storage: 'text-storage', neutral: 'text-text-muted' }
</script>

<template>
  <section
    :aria-label="`Selected: ${props.node.name}`"
    class="nodrag nopan grid w-64 gap-2.5 rounded-xl float-surface p-3"
    data-testid="selection-panel"
  >
    <header class="flex min-w-0 items-center gap-2.5">
      <span
        class="grid size-8 shrink-0 place-items-center rounded-md bg-elevated"
        :class="TONE_CLASS[info.tone]"
        aria-hidden="true"
      >
        <component
          :is="info.icon"
          class="size-4"
        />
      </span>
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm leading-5 font-semibold text-text">
          {{ props.node.name }}
        </p>
        <p class="truncate text-xs leading-4 text-text-muted">
          {{ info.label }}
        </p>
      </div>
      <Button
        variant="ghost"
        size="sm"
        class="h-7 shrink-0 gap-1 px-2 text-xs text-text-muted hover:text-text"
        aria-label="All details"
        aria-controls="design-details"
        @click="emit('details', $event)"
      >
        Details <ChevronRight
          class="size-3.5"
          aria-hidden="true"
        />
      </Button>
    </header>
    <dl class="grid grid-cols-2 gap-x-3 rounded-lg bg-elevated/60 px-2.5 py-1.5 text-xs canvas-phone:hidden">
      <div class="min-w-0">
        <dt class="text-text-muted">
          Technology
        </dt>
        <dd class="truncate font-medium text-text">
          {{ technologyReason ? 'None' : technology }}
        </dd>
      </div>
      <div class="min-w-0">
        <dt class="text-text-muted">
          Connections
        </dt>
        <dd class="truncate font-medium text-text">
          {{ connections }}
        </dd>
      </div>
    </dl>
    <div
      role="group"
      :aria-label="`Actions for ${props.node.name}`"
      class="flex min-w-0 flex-wrap items-center gap-0.5"
    >
      <IconButton
        label="Rename"
        :icon="Pencil"
        size="icon-sm"
        @click="emit('action', 'rename', $event)"
      />
      <IconButton
        label="Connect"
        :icon="Cable"
        size="icon-sm"
        shortcut="c"
        @click="emit('action', 'connect', $event)"
      />
      <IconButton
        label="Technology"
        :icon="Cpu"
        size="icon-sm"
        :disabled-reason="technologyReason"
        @click="emit('action', 'technology', $event)"
      />
      <IconButton
        label="Requirements"
        :icon="ListChecks"
        size="icon-sm"
        :disabled-reason="requirementsReason"
        @click="emit('action', 'requirements', $event)"
      />
      <span
        class="mx-1 h-5 w-px bg-line"
        aria-hidden="true"
      />
      <IconButton
        label="Duplicate"
        :icon="Copy"
        size="icon-sm"
        shortcut="mod+d"
        @click="emit('action', 'duplicate', $event)"
      />
      <IconButton
        label="Group"
        :icon="Group"
        size="icon-sm"
        shortcut="mod+g"
        @click="emit('action', 'group', $event)"
      />
      <IconButton
        v-if="styleButton"
        label="Style"
        :icon="Palette"
        size="icon-sm"
        @click="emit('style')"
      />
      <span class="ml-auto">
        <IconButton
          label="Delete"
          :icon="Trash2"
          size="icon-sm"
          shortcut="delete"
          @click="emit('action', 'delete', $event)"
        />
      </span>
    </div>
  </section>
</template>
