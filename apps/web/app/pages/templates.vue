<script setup lang="ts">
// Template gallery, prerendered at build time. Opening a template stores an independent copy in
// this browser (client-side, on click) and opens it; the template itself never changes.
import { computed, onMounted, ref } from 'vue'
import { AREA_LABEL, DESIGN_AREAS, type DesignArea } from '~/studio/designArea'
import type { DesignTemplate } from '~/utils/templates'
import { TEMPLATES } from '~/utils/templates'

usePageSeo({
  title: 'Architecture, cloud and pipeline templates · Cascade',
  description: 'Templates to copy and edit: example architectures and two AI designs, a containerized web app on Azure, AWS and Google Cloud, and GitHub Actions pipelines from pull request checks to a tagged release.',
})

const workspace = useWorkspace()
const route = useRoute()

// The page is prerendered without a query, so the filter in the address applies once it is mounted.
const mounted = ref(false)
onMounted(() => {
  mounted.value = true
})
const area = computed<DesignArea | undefined>(() => (mounted.value ? DESIGN_AREAS.find(a => a === route.query.design) : undefined))
const shown = computed(() => TEMPLATES.filter(t => !area.value || t.area === area.value))
const filters: readonly { area?: DesignArea, label: string }[] = [{ label: 'All' }, ...DESIGN_AREAS.map(a => ({ area: a, label: AREA_LABEL[a] }))]

async function open(template: DesignTemplate): Promise<void> {
  const project = await workspace.createFrom(template.load)
  if (project) await navigateTo(`/app/p/${encodeURIComponent(project.id)}/design`)
}
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-canvas">
    <SiteHeader />
    <main
      id="main"
      class="mx-auto grid w-full max-w-[1296px] content-start px-5 py-10 sm:px-8 sm:py-14"
    >
      <div class="grid gap-4 border-b border-line pb-8">
        <h1 class="text-4xl font-semibold tracking-tight text-text sm:text-5xl">
          Templates
        </h1>
        <p class="max-w-3xl text-base/relaxed text-text-muted">
          Open one to get your own copy, ready to edit.
        </p>
        <nav aria-label="Filter by design">
          <ul class="flex flex-wrap gap-1.5">
            <li
              v-for="filter in filters"
              :key="filter.label"
            >
              <NuxtLink
                :to="{ path: '/templates', query: filter.area ? { design: filter.area } : {} }"
                replace
                class="inline-flex min-h-9 items-center rounded-md px-3 text-sm font-medium pointer-coarse:min-h-11"
                :class="filter.area === area ? 'bg-elevated text-text' : 'text-text-muted hover:text-text'"
                :aria-current="filter.area === area ? 'true' : 'false'"
              >
                {{ filter.label }}
              </NuxtLink>
            </li>
          </ul>
        </nav>
        <details class="max-w-3xl text-sm text-text-muted">
          <summary class="w-fit cursor-pointer font-medium text-text hover:text-mint">
            About the templates
          </summary>
          <div class="mt-2 grid gap-2 text-sm/relaxed">
            <p>
              <strong class="font-medium text-text">Architecture.</strong> The minimal starter keeps its decisions open. The support
              assistant and document extraction propose patterns and one decision each for you to review, list
              questions still open, name no products, and are not simulated. The other four
              have operations, contracts and simulation scenarios, written to demonstrate messaging and simulation. Each uses the
              transactional outbox for events published alongside database writes, and idempotent
              consumers for redelivered messages. They record patterns and quality requirements
              but no technologies, so a plan generated from one lists technologies as not specified.
            </p>
            <p>
              <strong class="font-medium text-text">Cloud.</strong> One web app with a database, on three clouds. No provider page
              describes exactly this design, so each guide names its sources and what differs from them.
            </p>
            <p>
              <strong class="font-medium text-text">Pipeline.</strong> Three GitHub Actions pipelines for a Node.js project. Two deploy to
              Azure and have a small cloud page with the services they deploy to.
            </p>
          </div>
        </details>
      </div>
      <ul class="grid divide-y divide-line">
        <li
          v-for="template in shown"
          :key="template.id"
        >
          <TemplateCard
            :template="template"
            :busy="workspace.busy.value"
            @open="open(template)"
          />
        </li>
      </ul>
    </main>
  </div>
</template>
