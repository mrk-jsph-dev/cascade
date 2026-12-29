<script setup lang="ts">
// Template gallery, prerendered at build time. Opening a template stores an independent copy in
// this browser (client-side, on click) and opens it; the template itself never changes.
import { ref } from 'vue'
import { toast } from 'vue-sonner'
import type { DesignTemplate } from '~/utils/templates'
import { TEMPLATES } from '~/utils/templates'

usePageSeo({
  title: 'Software system templates to copy and edit · Cascade',
  description: 'Example systems to open on the canvas and change: an online shop, a wallet joined to a notification hub, an AI assistant, a web app on AWS and a release pipeline.',
})

const busy = ref(false)

/** The code that stores projects loads with the first copy; most visitors only look. */
async function open(template: DesignTemplate): Promise<void> {
  if (busy.value) return
  busy.value = true
  try {
    const workspace = await import('~/composables/useWorkspace').then(m => m.useWorkspace(), (error: unknown) => {
      console.error('The project storage did not load:', error)
      toast.error('The template did not load. Check the connection, then try again.')
    })
    const project = await workspace?.createFrom(template.load)
    if (project) await navigateTo(`/app/p/${encodeURIComponent(project.id)}/design`)
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-canvas">
    <SiteHeader />
    <main
      id="main"
      class="mx-auto grid w-full max-w-[1296px] content-start gap-8 px-5 py-10 sm:px-8 sm:py-14"
    >
      <div class="grid gap-3">
        <h1 class="text-4xl font-semibold tracking-tight text-text sm:text-5xl">
          Templates
        </h1>
        <p class="max-w-3xl text-base/relaxed text-text-muted">
          Open one to get your own copy, then change anything. They are examples, not
          recommendations. The guides explain the choices and what is still open.
        </p>
      </div>
      <ul class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-6">
        <li
          v-for="template in TEMPLATES"
          :key="template.id"
          class="grid"
        >
          <TemplateCard
            :template="template"
            :busy="busy"
            @open="open(template)"
          />
        </li>
      </ul>
    </main>
  </div>
</template>
