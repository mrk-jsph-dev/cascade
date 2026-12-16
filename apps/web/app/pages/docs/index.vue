<script setup lang="ts">
// Documentation index, prerendered at build time. Lists every page in the docs registry by section.
import { DOCS_PAGES, DOCS_SECTIONS } from '~/docs/pages'

useSeoMeta({
  title: 'Documentation · Cascade',
  description: 'How to use Cascade, how its simulation models a system, and what the generated code contains.',
})

const sections = DOCS_SECTIONS.map(section => ({ section, pages: DOCS_PAGES.filter(page => page.section === section) }))
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-canvas">
    <SiteHeader />
    <main
      id="main"
      class="mx-auto grid w-full max-w-6xl content-start gap-10 px-6 py-10"
    >
      <div class="grid gap-1">
        <h1 class="text-xl font-semibold text-text">
          Documentation
        </h1>
        <p class="max-w-2xl text-sm text-text-muted">
          How to use Cascade, what its simulated results mean, and what the generated code contains.
        </p>
      </div>
      <section
        v-for="group in sections"
        :key="group.section"
        :aria-labelledby="`docs-${group.section.replace(/\s+/g, '-').toLowerCase()}`"
        class="grid gap-4"
      >
        <h2
          :id="`docs-${group.section.replace(/\s+/g, '-').toLowerCase()}`"
          class="text-base font-semibold text-text"
        >
          {{ group.section }}
        </h2>
        <ul class="grid gap-4 md:grid-cols-2">
          <li
            v-for="page in group.pages"
            :key="page.path"
          >
            <NuxtLink
              :to="page.path"
              class="grid h-full content-start gap-1 rounded-xl border border-line bg-panel p-5 hover:border-line-strong"
            >
              <span class="text-sm font-semibold text-text">{{ page.title }}</span>
              <span class="text-sm text-text-muted">{{ page.summary }}</span>
            </NuxtLink>
          </li>
        </ul>
      </section>
    </main>
  </div>
</template>
