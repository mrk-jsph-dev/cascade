<script setup lang="ts">
import { usePipelineDesign } from '~/composables/usePipelineDesign'

/**
 * An empty pipeline page: start from a suggestion, or place stages. The canvas around it stays
 * live, so the first stage placed replaces it.
 */
const props = defineProps<{ compact: boolean }>()
const { doc, pipeline, editReason } = usePipelineDesign()
</script>

<template>
  <div
    class="pointer-events-none absolute inset-0 grid place-items-center p-4"
    data-testid="pipeline-empty"
  >
    <section
      aria-labelledby="pipeline-welcome-title"
      class="pointer-events-auto grid w-[min(440px,100%)] justify-items-center gap-3 rounded-2xl float-surface px-8 py-8 text-center"
    >
      <h2
        id="pipeline-welcome-title"
        class="text-2xl font-semibold text-text"
      >
        Start your pipeline
      </h2>
      <p
        v-if="editReason"
        class="text-base text-text-muted"
      >
        This page has no stages yet.
      </p>
      <template v-else>
        <p class="text-base text-text-muted">
          {{ props.compact ? 'Tap Add, choose a stage, then tap where it goes.' : 'Pick a stage with Add, or press /, then click where it goes.' }}
        </p>
        <PipelineSuggest
          v-if="pipeline.stages.length === 0"
          large
        />
        <p
          v-if="pipeline.stages.length === 0"
          class="text-sm text-text-muted"
        >
          Build, test, scan, then deploy{{ doc.design.delivery.environments.length > 0 ? ' to each environment' : '' }}. You can change all of it.
        </p>
        <PipelineHiddenStages class="justify-items-center" />
        <NuxtLink
          v-if="pipeline.stages.length === 0"
          to="/templates?design=pipeline"
          class="text-sm font-medium text-mint underline-offset-2 hover:underline"
        >
          Start from a template instead
        </NuxtLink>
        <p class="text-xs text-text-muted">
          A plan for you to build. Cascade never runs a pipeline or deploys anything.
        </p>
      </template>
    </section>
  </div>
</template>
