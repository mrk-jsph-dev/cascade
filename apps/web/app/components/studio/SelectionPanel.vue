<script setup lang="ts">
import type { Node } from '@cascade/model'
import { Cable, Copy, Cpu, Group, ListChecks, Pencil, Trash2 } from '@lucide/vue'
import { computed } from 'vue'
import type { ComponentTone } from '~/components/common/ComponentTile.vue'
import { Button } from '~/components/ui/button'
import { useStudioDocument } from '~/composables/useStudio'
import { technologyUnavailableReason, type SelectionAction } from '~/studio/actionBar'
import { sameScope } from '~/studio/designLabels'
import { NODE_KIND_INFO } from '~/studio/nodeKinds'

/**
 * The selected component's essentials, in a compact card at the canvas's left: what it is, its
 * technology and connections, and the actions that act on it, each labelled. Everything else
 * is one step further, in the sidebar's Details (All details). It shows only while one component
 * is selected, so an idle canvas carries no properties at all.
 * Each emitted action carries the click, so the page can return focus to the button that opened a
 * panel: WebKit does not focus a button on click.
 */
const props = defineProps<{ node: Node }>()
const emit = defineEmits<{ action: [action: SelectionAction, event: MouseEvent], details: [event: MouseEvent] }>()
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
const TONE_CLASS: Record<ComponentTone, string> = { compute: 'text-mint', messaging: 'text-messaging', storage: 'text-storage', neutral: 'text-text-muted' }
</script>

<template>
  <section
    :aria-label="`Selected: ${props.node.name}`"
    class="nodrag nopan grid w-72 gap-3.5 rounded-xl border border-control-border/60 bg-panel p-4 shadow-sm"
    data-testid="selection-panel"
  >
    <header class="flex min-w-0 items-center gap-2">
      <span
        class="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-elevated"
        :class="TONE_CLASS[info.tone]"
        aria-hidden="true"
      >
        <component
          :is="info.icon"
          class="size-5"
        />
      </span>
      <div class="min-w-0">
        <p class="truncate text-base font-semibold text-text">
          {{ props.node.name }}
        </p>
        <p class="truncate text-sm text-text-muted">
          {{ info.label }}
        </p>
      </div>
    </header>
    <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm max-sm:hidden">
      <dt class="text-text-muted">
        Technology
      </dt>
      <dd class="text-right text-text">
        {{ technologyReason ? 'None' : technology }}
      </dd>
      <dt class="text-text-muted">
        Connections
      </dt>
      <dd class="text-right text-text">
        {{ connections }}
      </dd>
    </dl>
    <div class="grid grid-cols-2 gap-2">
      <Button
        variant="outline"
        size="sm"
        class="h-9 text-sm"
        @click="emit('action', 'rename', $event)"
      >
        <Pencil aria-hidden="true" /> Rename
      </Button>
      <Button
        variant="outline"
        size="sm"
        class="h-9 text-sm"
        @click="emit('action', 'connect', $event)"
      >
        <Cable aria-hidden="true" /> Connect
      </Button>
      <DisabledReason :reason="technologyReason">
        <template #default="{ describedBy }">
          <Button
            variant="outline"
            size="sm"
            class="h-9 w-full text-sm"
            :disabled="!!technologyReason"
            :aria-describedby="describedBy"
            @click="emit('action', 'technology', $event)"
          >
            <Cpu aria-hidden="true" /> Technology
          </Button>
        </template>
      </DisabledReason>
      <Button
        variant="outline"
        size="sm"
        class="h-9 text-sm"
        @click="emit('action', 'requirements', $event)"
      >
        <ListChecks aria-hidden="true" /> Requirements
      </Button>
    </div>
    <div class="flex items-center justify-between gap-1 border-t border-line pt-3">
      <div class="flex items-center gap-0.5">
        <IconButton
          label="Duplicate"
          :icon="Copy"
          size="icon"
          shortcut="mod+d"
          @click="emit('action', 'duplicate', $event)"
        />
        <IconButton
          label="Group"
          :icon="Group"
          size="icon"
          shortcut="mod+g"
          @click="emit('action', 'group', $event)"
        />
        <IconButton
          label="Delete"
          :icon="Trash2"
          size="icon"
          shortcut="delete"
          @click="emit('action', 'delete', $event)"
        />
      </div>
      <Button
        variant="ghost"
        size="sm"
        class="h-9 text-sm"
        aria-controls="design-details"
        @click="emit('details', $event)"
      >
        All details
      </Button>
    </div>
  </section>
</template>
