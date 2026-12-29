<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { EXAMPLE_STEPS, type ExampleStep } from '~/landing/example'
import { EXAMPLE_LABEL } from '~/utils/publicCopy'

/**
 * The home page's example: a picture of one system and three buttons that show it drawn, with
 * types, and with requirements. Both arrangements are in the prerendered page and CSS shows the
 * one that fits, so nothing moves when the page's code runs.
 */
const step = ref<ExampleStep>('draw')
// A click made before the page's code runs would be lost, so the buttons wait for it.
const mounted = ref(false)
onMounted(() => {
  mounted.value = true
})
</script>

<template>
  <section
    aria-label="Example"
    class="flex min-h-0 flex-col"
    data-testid="landing-canvas"
    :data-ready="mounted ? '' : undefined"
  >
    <p class="px-4 pt-3 text-xs text-text-muted max-sm:sr-only">
      {{ EXAMPLE_LABEL }}
    </p>
    <div class="min-h-0 flex-1 p-3 sm:hidden">
      <LandingPicture
        :step="step"
        layout="narrow"
      />
    </div>
    <div class="min-h-0 flex-1 px-6 py-2 max-sm:hidden">
      <LandingPicture
        :step="step"
        layout="wide"
      />
    </div>
    <div class="grid shrink-0 justify-items-center gap-2 border-t border-line p-2 sm:p-4">
      <div
        role="group"
        aria-label="Show the example"
        class="flex max-w-full rounded-lg bg-elevated p-1"
      >
        <button
          v-for="(item, index) in EXAMPLE_STEPS"
          :key="item.id"
          type="button"
          class="min-h-9 rounded-md px-2 text-xs/tight font-medium text-text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-focus aria-pressed:bg-panel aria-pressed:text-mint aria-pressed:shadow-sm sm:px-4 sm:text-sm pointer-coarse:min-h-11"
          :aria-pressed="step === item.id"
          :disabled="!mounted"
          @click="step = item.id"
        >
          <span class="max-sm:hidden">{{ index + 1 }}. </span>{{ item.label }}
        </button>
      </div>
      <p
        class="text-center text-sm text-text-muted max-sm:sr-only"
        aria-live="polite"
      >
        {{ EXAMPLE_STEPS.find(item => item.id === step)!.text }}
      </p>
    </div>
  </section>
</template>
