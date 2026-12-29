<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { DesignTemplate } from '~/utils/templates'

/**
 * One template in the gallery: its drawing, name and one sentence. The whole card opens a copy: the
 * name is the button, and its hit area stretches over the card. The link to the guide sits above it.
 */
const props = defineProps<{
  template: DesignTemplate
  busy?: boolean
}>()

defineEmits<{ open: [] }>()

// The gallery is prerendered, so its buttons show before the page's code runs. A click made then
// would be lost; until the card is mounted its button is disabled, without looking different.
const mounted = ref(false)
onMounted(() => {
  mounted.value = true
})

const titleId = computed(() => `template-${props.template.id}-title`)
</script>

<template>
  <article
    class="group relative grid grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr] overflow-hidden rounded-xl border border-line bg-panel transition-[border-color,box-shadow,translate] duration-(--cascade-duration-base) focus-within:border-control-border hover:-translate-y-0.5 hover:border-control-border hover:shadow-lg hover:shadow-text/5"
    :aria-labelledby="titleId"
  >
    <div class="aspect-[16/9] border-b border-line bg-canvas p-4">
      <ArchitecturePreview :document="props.template.load" />
    </div>
    <div class="grid content-start gap-1 p-4">
      <h2
        :id="titleId"
        class="text-base font-semibold text-text"
      >
        {{ props.template.name }}
      </h2>
      <p class="text-sm text-text-muted">
        {{ props.template.description }}
      </p>
      <div class="mt-2 flex items-center gap-4 text-sm font-medium text-mint">
        <DisabledReason :reason="props.busy ? 'Creating a project…' : undefined">
          <template #default="{ describedBy }">
            <button
              type="button"
              class="min-h-6 underline-offset-4 group-hover:underline after:absolute after:inset-0 after:content-['']"
              :aria-label="`Open as copy: ${props.template.name}`"
              :disabled="props.busy || !mounted"
              :aria-describedby="describedBy"
              @click="$emit('open')"
            >
              Open as copy
            </button>
          </template>
        </DisabledReason>
        <NuxtLink
          v-if="props.template.guidePath"
          :to="props.template.guidePath"
          class="relative z-1 ml-auto inline-flex min-h-6 items-center text-text-muted underline-offset-4 hover:text-text hover:underline"
        >
          Guide<span class="sr-only"> for {{ props.template.name }}</span>
        </NuxtLink>
      </div>
    </div>
  </article>
</template>
