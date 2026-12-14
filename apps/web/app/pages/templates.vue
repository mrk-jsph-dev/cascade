<script setup lang="ts">
// Template gallery, prerendered at build time. Opening a template stores an independent copy in
// this browser (client-side, on click) and opens it; the template itself never changes.
import type { ArchitectureTemplate } from '~/utils/templates'
import { TEMPLATES } from '~/utils/templates'

useSeoMeta({
  title: 'Templates · Cascade',
  description: 'Example distributed architectures to start from: e-commerce, flash sale, digital wallet and notification hub.',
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
      class="mx-auto grid w-full max-w-6xl content-start gap-8 px-6 py-10"
    >
      <div class="grid gap-1">
        <h1 class="text-xl font-semibold text-text">
          Templates
        </h1>
        <p class="max-w-2xl text-sm text-text-muted">
          Complete example architectures with operations, contracts and simulation scenarios. Each
          one uses the transactional outbox for events published alongside database writes, and
          idempotent consumers for redelivered messages. Opening one creates your own copy.
        </p>
      </div>
      <ul class="grid gap-6 md:grid-cols-2">
        <li
          v-for="template in TEMPLATES"
          :key="template.id"
          class="grid"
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
