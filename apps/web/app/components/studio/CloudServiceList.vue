<script setup lang="ts">
import { PencilLine, Search } from '@lucide/vue'
import { computed, nextTick, onMounted, ref, useId, useTemplateRef, watch, type Component } from 'vue'
import { useCloudDesign } from '~/composables/useCloudDesign'
import { customServiceText, MAX_CUSTOM_SERVICE, paletteValue, SERVICE_DRAG_TYPE, serviceGlyph } from '~/studio/cloudAdapter'
import { searchServices, SERVICE_CATEGORIES, SERVICE_CATEGORY_LABEL, serviceEntry, serviceName, serviceSubtitle } from '~/studio/cloudServices'

/**
 * The chosen cloud's services in one searchable list, by purpose. The toolbar's picker, the search on
 * the canvas and the library all show it. Text that is typed can always be used as it is ("Other"),
 * for a service the list does not have, with or without a cloud. `existing` also lists the design's
 * services that this page does not show, which are placed, not copied.
 */
const props = defineProps<{ existing?: boolean, tall?: boolean }>()
const emit = defineEmits<{ choose: [value: string], chooseExisting: [serviceId: string], close: [], ready: [] }>()
const { studio, doc, catalog, cloud, editReason, catalogReason } = useCloudDesign()
const id = useId()
const query = ref('')
const active = ref(0)
const input = useTemplateRef<HTMLInputElement>('input')
const list = useTemplateRef<HTMLElement>('list')

interface Option {
  key: string
  label: string
  detail?: string
  icon: Component
  /** The heading above it, on the first option of each section. */
  heading?: string
  value?: string
  serviceId?: string
}

const options = computed<Option[]>(() => {
  const result: Option[] = []
  const section = (heading: string, items: Omit<Option, 'heading'>[]) => {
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
        serviceId: s.id,
        label: serviceName(doc.value, s, catalog.value),
        detail: serviceSubtitle(doc.value, s, catalog.value),
        icon: serviceGlyph(serviceEntry(catalog.value, s.mappingId)?.icon),
      }))
      .filter(o => words.every(word => `${o.label} ${o.detail}`.toLowerCase().includes(word))))
  }
  const found = searchServices(cloud.value, text)
  for (const category of SERVICE_CATEGORIES) {
    section(SERVICE_CATEGORY_LABEL[category], found.filter(s => s.category === category)
      .map(s => ({ key: s.id, value: paletteValue({ mappingId: s.id }), label: s.label, detail: s.note, icon: serviceGlyph(s.icon) })))
  }
  if (text) {
    section('Other', [{
      key: 'other',
      value: paletteValue({ customService: customServiceText(text) }),
      label: `Use “${customServiceText(text)}”`,
      detail: 'In your own words. Cascade does not check it.',
      icon: PencilLine,
    }])
  }
  return result
})

watch(query, () => {
  active.value = 0
})
watch(active, () => {
  list.value?.querySelector(`[id="${CSS.escape(`${id}-${active.value}`)}"]`)?.scrollIntoView({ block: 'nearest' })
}, { flush: 'post' })
// In a popover the search takes the focus as it opens; the library's page decides where its focus goes.
onMounted(() => {
  emit('ready')
  if (!props.tall) void nextTick(() => input.value?.focus())
})

function choose(option: Option | undefined): void {
  if (!option || editReason.value) return
  if (option.serviceId) emit('chooseExisting', option.serviceId)
  else if (option.value) emit('choose', option.value)
  if (option.key === 'other') query.value = ''
}

function onKeydown(event: KeyboardEvent): void {
  const count = options.value.length
  if (event.key === 'ArrowDown' && count) active.value = (active.value + 1) % count
  else if (event.key === 'ArrowUp' && count) active.value = (active.value - 1 + count) % count
  else if (event.key === 'Enter') choose(options.value[active.value])
  else if (event.key === 'Escape') {
    emit('close')
    return
  }
  else return
  event.preventDefault()
  event.stopPropagation()
}

function onDragStart(event: DragEvent, option: Option): void {
  if (!option.value || editReason.value) {
    event.preventDefault()
    return
  }
  event.dataTransfer?.setData(SERVICE_DRAG_TYPE, option.value)
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy'
}

defineExpose({ focus: () => input.value?.focus() })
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
    <div class="relative">
      <Search
        class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-text-muted"
        aria-hidden="true"
      />
      <input
        ref="input"
        v-model="query"
        type="text"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded="true"
        aria-autocomplete="list"
        :aria-controls="`${id}-list`"
        :aria-activedescendant="options[active] ? `${id}-${active}` : undefined"
        aria-label="Search cloud services"
        :placeholder="cloud ? `Search ${cloud.label} services…` : 'Name a service…'"
        :maxlength="MAX_CUSTOM_SERVICE"
        autocomplete="off"
        class="h-9 w-full rounded-lg border border-control-border bg-canvas pr-2 pl-8 text-sm text-text transition-colors outline-none focus-visible:border-mint focus-visible:bg-panel focus-visible:ring-2 focus-visible:ring-mint/30"
        @keydown="onKeydown"
      >
      <span
        class="sr-only"
        aria-live="polite"
      >{{ options.length === 0 ? 'No services listed.' : `${options.length} choices.` }}</span>
    </div>
    <p
      v-if="editReason"
      class="text-xs text-text-muted"
    >
      Services cannot be added while editing is unavailable.
    </p>
    <ul
      :id="`${id}-list`"
      ref="list"
      role="listbox"
      aria-label="Cloud services"
      class="grid auto-rows-max grid-cols-[minmax(0,1fr)] gap-0.5"
      :class="props.tall ? '' : 'max-h-[min(20rem,50vh)] overflow-y-auto'"
    >
      <template
        v-for="(option, index) in options"
        :key="option.key"
      >
        <li
          v-if="option.heading"
          role="presentation"
          class="px-2 pt-2 pb-1 text-2xs font-semibold tracking-wide text-text-muted uppercase first:pt-0"
        >
          {{ option.heading }}
        </li>
        <!-- Hover follows pointermove, so a list opening under a resting pointer keeps the arrow keys' choice. -->
        <li
          :id="`${id}-${index}`"
          role="option"
          :aria-selected="index === active"
          :aria-disabled="editReason ? true : undefined"
          :draggable="!!option.value && !editReason"
          :data-service="option.value"
          :data-service-id="option.serviceId"
          class="flex min-w-0 cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm aria-disabled:cursor-not-allowed aria-disabled:opacity-60 pointer-coarse:min-h-11"
          :class="index === active ? 'bg-mint-soft' : 'hover:bg-elevated'"
          @pointermove="active = index"
          @click="choose(option)"
          @dragstart="onDragStart($event, option)"
        >
          <component
            :is="option.icon"
            class="size-5 shrink-0 text-text-muted"
            aria-hidden="true"
          />
          <span class="min-w-0">
            <span class="block font-semibold text-text [overflow-wrap:anywhere]">{{ option.label }}</span>
            <span
              v-if="option.detail"
              class="block text-xs text-text-muted"
            >{{ option.detail }}</span>
          </span>
        </li>
      </template>
    </ul>
  </div>
</template>
