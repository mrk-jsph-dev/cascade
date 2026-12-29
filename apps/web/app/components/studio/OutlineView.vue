<script setup lang="ts">
import { Shapes } from '@lucide/vue'
import { computed, type Component } from 'vue'
import { Button } from '~/components/ui/button'
import { useCatalog, useChoiceLabels } from '~/composables/useCatalog'
import { useStudioContext, useStudioDocument, type StudioSelection } from '~/composables/useStudio'
import { serviceGlyph } from '~/studio/cloudPart'
import { serviceEntry, serviceName, serviceSubtitle } from '~/studio/cloudServices'
import { EDGE_KIND_LABEL } from '~/studio/connectionRules'
import { NODE_KIND_INFO } from '~/studio/nodeKinds'
import { STAGE_ICON, stageSubtitle, stepTitle } from '~/studio/pipelineStages'
import { annotationLabel, describedSubtitle } from '~/studio/projection'

/**
 * The whole project as a structured list: every component, cloud service and pipeline stage with
 * what it leads to, then the drawings of the page shown. An accessible alternative to the canvas.
 */
const emit = defineEmits<{ connect: [event: MouseEvent] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const { catalog } = useCatalog()
const choiceLabels = useChoiceLabels()

interface Line { key: string, text: string, select?: StudioSelection }
interface Item { key: string, name: string, detail: string, icon: Component, select: StudioSelection, connects: boolean, lines: Line[], linesLabel: string, ordered?: boolean }
interface Section { key: string, title: string, items: Item[] }

const EMPTY = { nodeIds: [], edgeIds: [] }
const groupNote = (groupId: string | undefined) => {
  const group = groupId && doc.value.groups.find(g => g.id === groupId)
  return group ? ` · group ${group.name}` : ''
}

const components = computed<Item[]>(() => doc.value.nodes.map(node => ({
  key: node.id,
  name: node.name,
  detail: `${NODE_KIND_INFO[node.kind].label} · ${describedSubtitle(node, doc.value, choiceLabels.value)}${groupNote(node.groupId)}`,
  icon: NODE_KIND_INFO[node.kind].icon,
  select: { ...EMPTY, nodeIds: [node.id] },
  connects: true,
  linesLabel: `Connections from ${node.name}`,
  lines: doc.value.edges.filter(e => e.source.nodeId === node.id).map(edge => ({
    key: edge.id,
    text: `${EDGE_KIND_LABEL[edge.kind]} → ${doc.value.nodes.find(n => n.id === edge.target.nodeId)?.name ?? edge.target.nodeId}`,
    select: { ...EMPTY, edgeIds: [edge.id] },
  })),
})))

const services = computed<Item[]>(() => {
  const { services: all, connections } = doc.value.design.delivery
  const nameOf = (id: string) => {
    const found = all.find(s => s.id === id)
    return found ? serviceName(doc.value, found, catalog.value) : id
  }
  return all.map((service) => {
    const name = nameOf(service.id)
    const runs = service.nodeIds.flatMap(id => doc.value.nodes.find(n => n.id === id)?.name ?? []).join(', ')
    return {
      key: service.id,
      name,
      detail: `${serviceSubtitle(doc.value, service, catalog.value)}${runs && runs !== name ? ` · runs ${runs}` : ''}${groupNote(service.groupId)}`,
      icon: serviceGlyph(serviceEntry(catalog.value, service.mappingId)?.icon),
      select: { ...EMPTY, serviceIds: [service.id] },
      connects: true,
      linesLabel: `Connections from ${name}`,
      lines: connections.filter(c => c.from === service.id).map(c => ({ key: c.id, text: `${c.label ? `${c.label} ` : ''}→ ${nameOf(c.to)}`, select: { ...EMPTY, connectionIds: [c.id] } })),
    }
  })
})

const stages = computed<Item[]>(() => {
  const all = doc.value.design.delivery.pipeline.stages
  return all.map((stage) => {
    const waitsFor = stage.dependsOn.map(id => all.find(s => s.id === id)?.name ?? id).join(', ')
    return {
      key: stage.id,
      name: stage.name,
      detail: `${stageSubtitle(doc.value, stage)}${waitsFor ? ` · waits for ${waitsFor}` : ''}${groupNote(stage.groupId)}`,
      icon: STAGE_ICON[stage.kind],
      select: { ...EMPTY, stageIds: [stage.id] },
      connects: true,
      linesLabel: `Steps of ${stage.name}`,
      ordered: true,
      lines: stage.steps.map(step => ({ key: step.id, text: stepTitle(doc.value, step, catalog.value) })),
    }
  })
})

const drawings = computed<Item[]>(() => (studio.page.value?.annotations ?? []).map(annotation => ({
  key: annotation.id,
  name: annotationLabel(annotation),
  detail: 'Drawing on this page',
  icon: Shapes,
  select: { ...EMPTY, annotationIds: [annotation.id] },
  connects: false,
  linesLabel: '',
  lines: [],
})))

const sections = computed<Section[]>(() => [
  { key: 'components', title: 'Components', items: components.value },
  { key: 'services', title: 'Cloud services', items: services.value },
  { key: 'stages', title: 'Pipeline stages', items: stages.value },
  { key: 'drawings', title: 'Drawings', items: drawings.value },
].filter(section => section.items.length > 0))

const SELECTED = ['nodeIds', 'edgeIds', 'serviceIds', 'connectionIds', 'stageIds', 'annotationIds'] as const
const isSelected = (target: StudioSelection) => SELECTED.some(key => target[key]?.[0] !== undefined && studio.selection.value[key]?.includes(target[key]![0]!))
</script>

<template>
  <div class="h-full overflow-y-auto p-6">
    <h2 class="mb-4 text-base font-semibold text-text">
      Outline
    </h2>
    <StateMessage
      v-if="sections.length === 0"
      kind="empty"
      title="Nothing here yet"
      description="What you add or draw appears here as a list."
    />
    <section
      v-for="section in sections"
      :key="section.key"
      class="mb-6 max-w-3xl"
      :aria-labelledby="`outline-title-${section.key}`"
    >
      <h3
        :id="`outline-title-${section.key}`"
        class="mb-2 text-xs font-semibold text-text-muted"
      >
        {{ section.title }}
      </h3>
      <ul
        class="grid gap-2"
        :aria-labelledby="`outline-title-${section.key}`"
      >
        <li
          v-for="item in section.items"
          :key="item.key"
          class="rounded-lg border bg-panel p-3"
          :class="isSelected(item.select) ? 'border-mint' : 'border-line'"
        >
          <div class="flex items-center gap-3">
            <component
              :is="item.icon"
              class="size-5 shrink-0 text-text-muted"
              aria-hidden="true"
            />
            <span class="min-w-0 flex-1">
              <button
                type="button"
                class="block text-left text-sm font-semibold [overflow-wrap:anywhere] text-text hover:text-mint"
                :aria-current="isSelected(item.select) ? 'true' : undefined"
                :aria-describedby="`outline-${section.key}-${item.key}`"
                @click="studio.select(item.select)"
              >{{ item.name }}</button>
              <span
                :id="`outline-${section.key}-${item.key}`"
                class="block text-xs [overflow-wrap:anywhere] text-text-muted"
              >{{ item.detail }}</span>
            </span>
            <Button
              v-if="item.connects && isSelected(item.select) && studio.editable.value"
              variant="outline"
              size="sm"
              @click="emit('connect', $event)"
            >
              Connect…
            </Button>
          </div>
          <component
            :is="item.ordered ? 'ol' : 'ul'"
            v-if="item.lines.length > 0"
            class="mt-2 ml-8 grid gap-1 text-xs [overflow-wrap:anywhere] text-text"
            :class="{ 'list-inside list-decimal': item.ordered }"
            :aria-label="item.linesLabel"
          >
            <li
              v-for="line in item.lines"
              :key="line.key"
            >
              <button
                v-if="line.select"
                type="button"
                class="min-h-6 rounded px-1 text-left hover:text-mint"
                :class="isSelected(line.select) ? 'text-mint' : 'text-text'"
                @click="studio.select(line.select)"
              >
                {{ line.text }}
              </button>
              <template v-else>
                {{ line.text }}
              </template>
            </li>
          </component>
        </li>
      </ul>
    </section>
  </div>
</template>
