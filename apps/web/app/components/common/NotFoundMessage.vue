<script setup lang="ts">
import { ArrowRight, Layers } from '@lucide/vue'
import { Button } from '~/components/ui/button'

/**
 * Whole-page "not found" message: a small three-node illustration with the middle node marked
 * missing, a large title, the explanation and the ways out (by default, back to the projects or
 * to the templates). `alert` announces it when it replaces content that was loading.
 */
const props = defineProps<{
  title: string
  description: string
  titleTag?: 'h1' | 'p'
  alert?: boolean
}>()
</script>

<template>
  <div
    class="grid justify-items-center gap-5 px-5 py-10 text-center"
    :role="props.alert ? 'alert' : undefined"
  >
    <div
      class="flex items-center"
      aria-hidden="true"
    >
      <span class="grid size-10 place-items-center rounded-md border border-control-border bg-panel">
        <span class="size-4 rounded-full border border-control-border" />
      </span>
      <span class="w-5 border-t border-dashed border-control-border" />
      <span class="grid size-10 place-items-center rounded-md border border-failure/50 bg-panel">
        <span class="size-4 rounded-full border border-failure/50" />
      </span>
      <span class="w-5 border-t border-dashed border-control-border" />
      <span class="grid size-10 place-items-center rounded-md border border-control-border bg-panel">
        <span class="size-4 rounded-full border border-control-border" />
      </span>
    </div>
    <component
      :is="props.titleTag ?? 'h1'"
      class="text-4xl font-semibold tracking-tight text-text"
    >
      {{ props.title }}
    </component>
    <p class="max-w-md text-base text-text-muted">
      {{ props.description }}
    </p>
    <div class="flex flex-wrap justify-center gap-3">
      <slot>
        <Button
          size="lg"
          as-child
        >
          <NuxtLink to="/app">
            <ArrowRight aria-hidden="true" />
            Back to projects
          </NuxtLink>
        </Button>
        <Button
          size="lg"
          variant="outline"
          as-child
        >
          <NuxtLink to="/templates">
            <Layers aria-hidden="true" />
            Browse templates
          </NuxtLink>
        </Button>
      </slot>
    </div>
  </div>
</template>
