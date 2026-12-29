<script setup lang="ts">
// Documentation index, prerendered at build time. Lists every page in the docs registry by section.
import { DOCS_PAGES, DOCS_SECTIONS } from '~/docs/pages'

usePageSeo({
  title: 'Documentation · Cascade',
  description: 'How to draw a software system in Cascade and generate a technical plan for your coding agent, with template guides and every check.',
})

const sections = DOCS_SECTIONS.map(section => ({ section, pages: DOCS_PAGES.filter(page => page.section === section) }))
const sectionId = (section: string) => `docs-${section.replace(/\s+/g, '-').toLowerCase()}`
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-canvas">
    <SiteHeader />
    <main
      id="main"
      class="mx-auto grid w-full max-w-4xl content-start gap-10 px-5 py-10 sm:px-8 sm:py-14"
    >
      <div class="grid gap-4">
        <h1 class="text-4xl font-semibold tracking-tight text-text sm:text-5xl">
          Documentation
        </h1>
        <p class="text-[16px]/relaxed text-text-muted">
          New here? Start with the first guide. The rest is there when you need it.
        </p>
        <p class="text-sm text-text-muted">
          Found a problem? <a
            href="https://github.com/mrk-jsph-dev/cascade/issues"
            rel="noopener"
            class="font-medium text-mint underline underline-offset-4"
          >Report it on GitHub</a>. Cascade also lists its <a
            href="/third-party-notices.txt"
            class="font-medium text-mint underline underline-offset-4"
          >third-party notices</a>.
        </p>
      </div>
      <section
        v-for="group in sections"
        :key="group.section"
        :aria-labelledby="sectionId(group.section)"
        class="grid gap-3 scroll-mt-6"
      >
        <h2
          :id="sectionId(group.section)"
          class="text-lg font-semibold text-text"
        >
          {{ group.section }}
        </h2>
        <ul class="grid gap-3 sm:grid-cols-2">
          <li
            v-for="page in group.pages"
            :key="page.path"
            class="grid"
          >
            <NuxtLink
              :to="page.path"
              class="group grid content-start gap-1 rounded-xl border border-line bg-panel p-4 hover:border-control-border"
            >
              <span class="font-semibold text-mint group-hover:underline">{{ page.title }}</span>
              <span
                v-if="group.section !== 'Template guides'"
                class="text-sm text-text-muted"
              >{{ page.summary }}</span>
            </NuxtLink>
          </li>
        </ul>
      </section>
    </main>
  </div>
</template>
