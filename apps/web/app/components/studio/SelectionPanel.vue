<script setup lang="ts">
import type { CloudService, PipelineStage } from '@cascade/model'
import { ArrowRight, Boxes, BringToFront, Cable, Check, ChevronRight, Copy, Cpu, Group, ListChecks, Maximize2, Minimize2, Pencil, SendToBack, Shapes, Trash2, Ungroup } from '@lucide/vue'
import { computed, type Component } from 'vue'
import { Button } from '~/components/ui/button'
import { useCatalog } from '~/composables/useCatalog'
import { formatKeys, isApplePlatform } from '~/composables/useShortcuts'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { requirementsUnavailableReason, technologyUnavailableReason, type SelectionAction } from '~/studio/actionBar'
import { canvasIdsOf, cardsOf, WHOLE_PAGE } from '~/studio/cardIds'
import { confirmServices, findConnection } from '~/studio/cloudCommands'
import { serviceGlyph } from '~/studio/cloudPart'
import { serviceEntry, serviceName, serviceSubtitle } from '~/studio/cloudServices'
import { COLOR_CLASSES } from '~/studio/colors'
import { EDGE_KIND_LABEL } from '~/studio/connectionRules'
import { sameScope } from '~/studio/designLabels'
import { findEdge, findNode } from '~/studio/documentEdits'
import { nodeIcon } from '~/studio/nodeKinds'
import { isBox } from '~/studio/pageCommands'
import { findWait } from '~/studio/pipelineCommands'
import { STAGE_ICON, stageSubtitle } from '~/studio/pipelineStages'
import { annotationLabel, kindName, nodeColor } from '~/studio/projection'
import StyleBar from './StyleBar.vue'

/**
 * The one panel of the selection, whatever is selected: what it is, how it looks and what can be
 * done with it. A component and a connection also show their technology and requirements, and a box
 * without a type asks what it is. Everything else is one step further, in Details. With nothing
 * selected the canvas shows no properties at all.
 *
 * Each action carries the click, so the page can return focus to the button that opened a panel:
 * WebKit does not focus a button on click.
 */
// With the details open beside the canvas, this panel is their last row instead of a second panel: they
// say what is selected, and it keeps the tools. The rest stays in the page, hidden, so that focus can
// return to the button that opened them.
const props = defineProps<{ inDetails?: boolean }>()
const emit = defineEmits<{ action: [action: SelectionAction, event: MouseEvent] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const { catalog } = useCatalog()

interface Subject { title: string, detail: string, icon: Component, tint?: string }

const selection = computed(() => studio.selection.value)
const ids = computed(() => canvasIdsOf(selection.value))
const count = computed(() => ids.value.nodes.length + ids.value.lines.length)
const cards = computed(() => cardsOf(selection.value))
const drawings = computed(() => (studio.page.value?.annotations ?? []).filter(a => selection.value.annotationIds?.includes(a.id)))
const one = computed(() => count.value === 1)
const delivery = computed(() => doc.value.design.delivery)

const node = computed(() => (one.value && cards.value[0]?.kind === 'component' ? findNode(doc.value, cards.value[0].id) : undefined))
const service = computed<CloudService | undefined>(() => (one.value && cards.value[0]?.kind === 'service' ? delivery.value.services.find(s => s.id === cards.value[0]!.id) : undefined))
const stage = computed<PipelineStage | undefined>(() => (one.value && cards.value[0]?.kind === 'stage' ? delivery.value.pipeline.stages.find(s => s.id === cards.value[0]!.id) : undefined))
const edge = computed(() => (one.value && selection.value.edgeIds[0] ? findEdge(doc.value, selection.value.edgeIds[0]) : undefined))
const group = computed(() => doc.value.groups.find(g => g.id === selection.value.groupId))

const whole = computed(() => selection.value.groupId === WHOLE_PAGE)
const closed = computed(() => whole.value || !!studio.page.value?.layout.groups.some(g => g.collapsed && g.groupId === selection.value.groupId))
/** A group and several items can be shown as one card; one item is a card already. */
const folds = computed(() => !!selection.value.groupId || ids.value.nodes.length > 1)

const serviceTitle = (id: string) => {
  const found = delivery.value.services.find(s => s.id === id)
  return found ? serviceName(doc.value, found, catalog.value) : '?'
}
const nodeTitle = (id: string) => findNode(doc.value, id)?.name ?? '?'

/** A line that is not a connection between components. */
function lineSubject(): Subject | undefined {
  const { connectionIds = [], runIds = [], waitIds = [] } = selection.value
  const link = connectionIds[0] ? findConnection(doc.value, connectionIds[0]) : undefined
  if (link) return { title: `${serviceTitle(link.from)} → ${serviceTitle(link.to)}`, detail: link.label || 'Connection between services', icon: ArrowRight }
  const wait = waitIds[0] ? findWait(doc.value, waitIds[0]) : undefined
  if (wait) return { title: `${wait.from.name} → ${wait.to.name}`, detail: `${wait.to.name} waits for ${wait.from.name}`, icon: ArrowRight }
  if (!runIds[0]) return undefined
  const [serviceId, nodeId] = runIds[0].split(':') as [string, string]
  return { title: `${nodeTitle(nodeId)} → ${serviceTitle(serviceId)}`, detail: 'Runs on', icon: ArrowRight }
}

const subject = computed<Subject>(() => {
  if (group.value) return { title: group.value.name, detail: closed.value ? 'Closed group' : 'Group', icon: closed.value ? Boxes : Group }
  if (whole.value) return { title: doc.value.pages.length === 1 ? doc.value.name : studio.page.value!.name, detail: 'Whole design', icon: Boxes }
  if (node.value) return { title: node.value.name, detail: kindName(node.value), icon: nodeIcon(node.value), tint: COLOR_CLASSES[nodeColor(node.value)].text }
  if (service.value) return { title: serviceTitle(service.value.id), detail: serviceSubtitle(doc.value, service.value, catalog.value), icon: serviceGlyph(serviceEntry(catalog.value, service.value.mappingId)?.icon) }
  if (stage.value) return { title: stage.value.name, detail: stageSubtitle(doc.value, stage.value), icon: STAGE_ICON[stage.value.kind] }
  if (edge.value) {
    const { kind, source, target } = edge.value
    return { title: `${nodeTitle(source.nodeId)} → ${nodeTitle(target.nodeId)}`, detail: kind === 'draft' ? 'Connection, meaning not chosen' : `${EDGE_KIND_LABEL[kind]} connection`, icon: ArrowRight }
  }
  if (one.value && drawings.value[0]) {
    const [shape, ...text] = annotationLabel(drawings.value[0]).split(': ')
    return { title: text.join(': ') || shape!, detail: text.length > 0 ? shape! : 'Drawing', icon: drawings.value[0].points ? ArrowRight : Shapes }
  }
  return (one.value ? lineSubject() : undefined) ?? { title: `${count.value} selected`, detail: 'Several items', icon: Shapes }
})

const scope = computed(() => (node.value ? { level: 'component' as const, targetId: node.value.id } : edge.value ? { level: 'connection' as const, targetId: edge.value.id } : undefined))
const technology = computed(() => {
  if (!node.value || technologyUnavailableReason(node.value)) return undefined
  const items = doc.value.design.technologies.filter(t => sameScope(t.scope, scope.value!))
  const chosen = items.filter(t => t.choice !== undefined).length
  return chosen === 0 ? 'Not chosen' : `${chosen} chosen`
})
const requirements = computed(() => {
  if (!scope.value || (node.value && requirementsUnavailableReason(node.value))) return undefined
  const { qualityRequirements, patterns } = doc.value.design
  const recorded = [...qualityRequirements, ...patterns].filter(r => sameScope(r.scope, scope.value!)).length
  return recorded === 0 ? 'None' : `${recorded} recorded`
})
const rows = computed(() => [
  ...(technology.value ? [{ action: 'technology' as const, label: 'Technology', value: technology.value, icon: Cpu }] : []),
  ...(requirements.value ? [{ action: 'requirements' as const, label: 'Requirements', value: requirements.value, icon: ListChecks }] : []),
])

/** The selected boxes, when that is all there is: each can become a component, a service or a stage. */
const boxes = computed(() => (drawings.value.length > 0 && drawings.value.length === count.value && drawings.value.every(isBox) ? drawings.value.length : 0))
const hasText = computed(() => one.value && !!drawings.value[0] && drawings.value[0].shape !== 'draw')
const onlyLines = computed(() => ids.value.nodes.length === 0)

const actions = computed(() => [
  ...(one.value && (cards.value.length > 0 || selection.value.groupId) ? [{ action: 'rename' as const, label: 'Rename', icon: Pencil, keys: 'f2' }] : []),
  ...(hasText.value ? [{ action: 'rename' as const, label: 'Edit text', icon: Pencil, keys: 'f2' }] : []),
  ...(one.value && (cards.value.length > 0 || boxes.value > 0 || group.value) ? [{ action: 'connect' as const, label: 'Connect', icon: Cable, keys: 'c' }] : []),
  ...(onlyLines.value
    ? []
    : [
        { action: 'duplicate' as const, label: 'Duplicate', icon: Copy, keys: 'mod+d' },
        ...(selection.value.groupId ? [] : [{ action: 'group' as const, label: 'Group', icon: Group, keys: 'mod+g' }]),
        ...(group.value
          ? [{ action: 'ungroup' as const, label: 'Ungroup', icon: Ungroup, keys: undefined }]
          : whole.value ? [] : [{ action: 'front' as const, label: 'Bring to front', icon: BringToFront, keys: 'mod+]' }, { action: 'back' as const, label: 'Send to back', icon: SendToBack, keys: 'mod+[' }]),
      ]),
])
const foldKeys = formatKeys('shift+g').join(isApplePlatform() ? '' : '+')
</script>

<template>
  <section
    :aria-label="`Selected: ${subject.title}`"
    class="nodrag nopan grid gap-2.5"
    :class="props.inDetails ? 'border-t border-line px-4 py-3' : 'w-64 rounded-xl float-surface p-3 canvas-phone:w-full canvas-phone:gap-1.5 canvas-phone:p-2'"
    data-testid="selection-panel"
  >
    <header
      v-show="!props.inDetails"
      class="flex min-w-0 items-center gap-2.5"
    >
      <span
        class="grid size-8 shrink-0 place-items-center rounded-md bg-elevated"
        :class="subject.tint ?? 'text-text-muted'"
        aria-hidden="true"
      >
        <component
          :is="subject.icon"
          class="size-4"
        />
      </span>
      <div class="min-w-0 flex-1">
        <p
          class="line-clamp-2 text-sm leading-5 font-semibold break-words text-text"
          :title="subject.title"
        >
          {{ subject.title }}
        </p>
        <p
          class="truncate text-xs leading-4 text-text-muted"
          :title="subject.detail"
        >
          {{ subject.detail }}
        </p>
      </div>
      <Button
        variant="ghost"
        size="sm"
        class="h-7 shrink-0 gap-1 px-2 text-xs text-text-muted hover:text-text"
        aria-label="All details"
        aria-controls="design-details"
        @click="emit('action', 'details', $event)"
      >
        Details <ChevronRight
          class="size-3.5"
          aria-hidden="true"
        />
      </Button>
    </header>
    <div
      v-if="boxes > 0"
      class="grid gap-1.5"
    >
      <Button
        variant="outline"
        size="sm"
        class="w-full"
        aria-keyshortcuts="/"
        aria-describedby="what-is-this-note"
        data-testid="what-is-this"
        @click="emit('action', 'convert', $event)"
      >
        <Shapes aria-hidden="true" /> {{ boxes === 1 ? 'What is this?' : 'What are these?' }}
        <span
          aria-hidden="true"
          class="hidden font-normal text-text-muted canvas-phone:inline"
        >Optional</span>
      </Button>
      <p
        id="what-is-this-note"
        class="text-xs text-text-muted canvas-phone:sr-only"
      >
        Optional. Choosing a type turns {{ boxes === 1 ? 'it into a card. Its' : 'them into cards. Their' }} text, place, color and arrows stay.
      </p>
    </div>
    <Button
      v-if="service?.decision.status === 'proposed'"
      variant="outline"
      size="sm"
      data-testid="confirm-service"
      @click="studio.execute(confirmServices([service.id]))"
    >
      <Check aria-hidden="true" /> Confirm this suggestion
    </Button>
    <Button
      v-if="folds"
      variant="outline"
      size="sm"
      aria-keyshortcuts="Shift+G"
      data-testid="fold"
      @click="emit('action', 'fold', $event)"
    >
      <component
        :is="closed ? Maximize2 : Minimize2"
        aria-hidden="true"
      /> {{ closed ? 'Open' : 'Show as one card' }}
      <span class="font-normal text-text-muted">{{ foldKeys }}</span>
    </Button>
    <ul
      v-if="rows.length > 0"
      v-show="!props.inDetails"
      class="-mx-1.5 grid canvas-phone:hidden"
    >
      <li
        v-for="row in rows"
        :key="row.action"
      >
        <button
          type="button"
          class="flex min-h-8 w-full items-center gap-2 rounded-md px-1.5 text-left text-xs hover:bg-elevated focus-visible:outline-2 focus-visible:outline-focus"
          @click="emit('action', row.action, $event)"
        >
          <component
            :is="row.icon"
            class="size-3.5 shrink-0 text-text-muted"
            aria-hidden="true"
          />
          <span class="font-medium text-text">{{ row.label }}</span>
          <span class="ml-auto truncate text-text-muted">{{ row.value }}</span>
          <ChevronRight
            class="size-3.5 shrink-0 text-text-muted"
            aria-hidden="true"
          />
        </button>
      </li>
    </ul>
    <!-- A phone keeps these in one row to swipe, so that the panel leaves the drawing in view. -->
    <div class="-mx-1 grid gap-2.5 canvas-phone:flex canvas-phone:overflow-x-auto canvas-phone:*:shrink-0">
      <StyleBar />
      <div
        role="group"
        :aria-label="`Actions for ${subject.title}`"
        class="flex min-w-0 flex-wrap items-center gap-0.5 canvas-phone:grow canvas-phone:flex-nowrap"
      >
        <IconButton
          v-for="item in actions"
          :key="item.action"
          :label="item.label"
          :icon="item.icon"
          size="icon-sm"
          :shortcut="item.keys"
          @click="emit('action', item.action, $event)"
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
    </div>
  </section>
</template>
