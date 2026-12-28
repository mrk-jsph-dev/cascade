<script setup lang="ts">
import { PencilLine } from '@lucide/vue'
import { computed, ref } from 'vue'
import { useCloudDesign } from '~/composables/useCloudDesign'
import { ownWords } from '~/studio/cardText'
import { paletteValue, SERVICE_DRAG_TYPE, serviceGlyph } from '~/studio/cloudAdapter'
import { searchServices, SERVICE_CATEGORIES, SERVICE_CATEGORY_LABEL, serviceEntry, serviceName, serviceSubtitle } from '~/studio/cloudServices'
import CardChoiceList, { type CardChoice } from './CardChoiceList.vue'

/**
 * The chosen cloud's services in one searchable list, by purpose. The toolbar's picker, the search on
 * the canvas and the library all show it. Text that is typed can always be used as it is ("Other"),
 * for a service the list does not have, with or without a cloud. `existing` also lists the design's
 * services that this page does not show, which are placed, not copied.
 */
const props = defineProps<{ existing?: boolean, tall?: boolean }>()
const emit = defineEmits<{ choose: [value: string], chooseExisting: [serviceId: string], close: [], ready: [] }>()
const { studio, doc, catalog, cloud, editReason, catalogReason } = useCloudDesign()
const query = ref('')
const draggable = (value: string) => ({ value, drag: { [SERVICE_DRAG_TYPE]: value } })

const options = computed<CardChoice[]>(() => {
  const result: CardChoice[] = []
  const section = (heading: string, items: Omit<CardChoice, 'heading'>[]) => {
    items.forEach((item, index) => result.push(index === 0 ? { ...item, heading } : item))
  }
  const text = query.value.trim()
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  if (props.existing) {
    const placed = new Set(studio.page.value?.layout.services?.map(p => p.serviceId))
    section('Already in this design', doc.value.design.delivery.services
      .filter(s => !placed.has(s.id))
      .map(s => ({
        key: `existing-${s.id}`,
        existingId: s.id,
        label: serviceName(doc.value, s, catalog.value),
        detail: serviceSubtitle(doc.value, s, catalog.value),
        icon: serviceGlyph(serviceEntry(catalog.value, s.mappingId)?.icon),
      }))
      .filter(o => words.every(word => `${o.label} ${o.detail}`.toLowerCase().includes(word))))
  }
  const found = searchServices(cloud.value, text)
  for (const category of SERVICE_CATEGORIES) {
    section(SERVICE_CATEGORY_LABEL[category], found.filter(s => s.category === category)
      .map(s => ({ key: s.id, ...draggable(paletteValue({ mappingId: s.id })), label: s.label, detail: s.note, icon: serviceGlyph(s.icon) })))
  }
  if (text) {
    section('Other', [{
      key: 'other',
      ...draggable(paletteValue({ customService: ownWords(text) })),
      label: `Use “${ownWords(text)}”`,
      detail: 'In your own words. Cascade does not check it.',
      icon: PencilLine,
    }])
  }
  return result
})

function choose(option: CardChoice): void {
  if (option.existingId) emit('chooseExisting', option.existingId)
  else if (option.value) emit('choose', option.value)
  if (option.key === 'other') query.value = ''
}
</script>

<template>
  <div class="grid min-w-0 gap-2">
    <div
      v-if="!cloud"
      class="grid gap-2 rounded-lg border border-line bg-elevated/60 p-3"
    >
      <p class="text-xs text-text">
        {{ doc.design.delivery.target ? catalogReason : 'Choose a cloud to see its services, or type the name of any service below.' }}
      </p>
      <CloudChoice v-if="!doc.design.delivery.target" />
    </div>
    <CardChoiceList
      v-model:query="query"
      :options="options"
      search-label="Search cloud services"
      list-label="Cloud services"
      :placeholder="cloud ? `Search ${cloud.label} services…` : 'Name a service…'"
      :disabled-note="editReason && 'Services cannot be added while editing is unavailable.'"
      :tall="props.tall"
      @choose="choose"
      @close="emit('close')"
      @ready="emit('ready')"
    />
  </div>
</template>
