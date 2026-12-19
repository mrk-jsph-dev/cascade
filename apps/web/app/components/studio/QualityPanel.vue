<script setup lang="ts">
import type { DesignScope, Edge, Node } from '@cascade/model'
import { Shield } from '@lucide/vue'
import { computed } from 'vue'
import { useStudioDocument } from '~/composables/useStudio'
import { scopeName } from '~/studio/designLabels'

/**
 * The rail's Quality panel: quality requirements and patterns for the selected component or
 * connection, or for the whole system when nothing single is selected.
 */
const props = defineProps<{ node?: Node, edge?: Edge }>()
const emit = defineEmits<{ close: [] }>()
const doc = useStudioDocument()

const scope = computed<DesignScope>(() => props.node
  ? { level: 'component', targetId: props.node.id }
  : props.edge ? { level: 'connection', targetId: props.edge.id } : { level: 'system' })
const key = computed(() => `${scope.value.level}:${scope.value.targetId ?? ''}`)
</script>

<template>
  <SidePanel
    title="Quality attributes"
    :icon="Shield"
    closable
    @close="emit('close')"
  >
    <RequirementsEditor
      :key="key"
      :scope="scope"
      :scope-label="scope.level === 'system' ? 'Whole system' : scopeName(doc, scope)"
    />
  </SidePanel>
</template>
