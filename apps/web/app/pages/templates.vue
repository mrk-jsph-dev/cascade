<script setup lang="ts">
// Template gallery, prerendered at build time. Opening a template stores an independent copy in
// this browser (client-side, on click) and opens it; the template itself never changes.
import type { ArchitectureTemplate } from '~/utils/templates'
import { TEMPLATES } from '~/utils/templates'

usePageSeo({
  title: 'Templates · Cascade',
  description: 'A minimal starter, two AI designs (a support assistant and document extraction), and example architectures that demonstrate messaging and simulation: e-commerce, flash sale, digital wallet and notification hub.',
})

const workspace = useWorkspace()

async function open(template: ArchitectureTemplate): Promise<void> {
  const project = await workspace.createFrom(template.document)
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
        <details class="max-w-3xl text-sm text-text-muted">
          <summary class="w-fit cursor-pointer font-medium text-text hover:text-mint">
            About the examples
          </summary>
          <p class="mt-2 text-sm/relaxed">
            The minimal starter keeps its decisions open. The support assistant and
            document extraction propose patterns and one decision each for you to review, list
            questions still open, name no products, and are not simulated. The other four
            have operations, contracts and simulation scenarios, written to demonstrate messaging and simulation. Each uses the
            transactional outbox for events published alongside database writes, and idempotent
            consumers for redelivered messages. They record patterns and quality requirements
            but no technologies, so a plan generated from one lists technologies as not specified.
          </p>
        </details>
      </div>
      <ul class="grid divide-y divide-line">
        <li
          v-for="template in TEMPLATES"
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
