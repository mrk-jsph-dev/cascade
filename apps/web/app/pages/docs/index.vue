<script setup lang="ts">
// Documentation index, prerendered at build time. Lists every page in the docs registry by section.
import { ArrowRight, BookOpen } from '@lucide/vue'
import { DOCS_PAGES, DOCS_SECTIONS } from '~/docs/pages'

usePageSeo({
  title: 'Documentation · Cascade',
  description: 'How to place and connect components in Cascade and generate a technical plan package, plus the optional simulation model and deployment and pipeline design.',
})

const sections = DOCS_SECTIONS.map(section => ({ section, pages: DOCS_PAGES.filter(page => page.section === section) }))
const sectionId = (section: string) => `docs-${section.replace(/\s+/g, '-').toLowerCase()}`
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-canvas">
    <SiteHeader />
    <div class="mx-auto grid w-full max-w-[1296px] gap-10 px-5 py-10 sm:px-8 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-12 lg:grid-cols-[16rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)_12rem]">
      <DocsNav />
      <main
        id="main"
        class="grid min-w-0 max-w-3xl content-start gap-10"
      >
        <div class="grid gap-4">
          <h1 class="text-[clamp(32px,5vw,44px)] leading-tight font-semibold tracking-tight text-text">
            Documentation
          </h1>
          <p class="text-[16px]/relaxed text-text-muted">
            How to place and connect components and generate a technical plan package, what the optional
            simulation model means, and how the optional deployment and pipeline design works.
          </p>
          <p class="text-sm text-text-muted">
            Found a problem? <a
              href="https://github.com/mrk-jsph-dev/cascade/issues"
              rel="noopener"
              class="font-medium text-mint underline underline-offset-4"
            >Report it on GitHub</a>.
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
            class="text-sm font-semibold text-text-muted"
          >
            {{ group.section }}
          </h2>
          <ul class="grid divide-y divide-line border-y border-line">
            <li
              v-for="page in group.pages"
              :key="page.path"
            >
              <NuxtLink
                :to="page.path"
                class="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 py-4"
              >
                <BookOpen
                  class="mt-1 size-4 text-text-muted"
                  aria-hidden="true"
                />
                <span class="grid gap-1">
                  <span class="text-lg font-semibold text-mint group-hover:underline">{{ page.title }}</span>
                  <span class="text-sm text-text-muted">{{ page.summary }}</span>
                </span>
                <ArrowRight
                  class="mt-1 size-4 text-text-muted group-hover:text-mint"
                  aria-hidden="true"
                />
              </NuxtLink>
            </li>
          </ul>
        </section>
      </main>
      <nav
        aria-label="Browse by topic"
        class="hidden content-start gap-2 self-start border-l border-line pl-4 text-xs xl:grid"
      >
        <p class="font-semibold text-text">
          Browse by topic
        </p>
        <a
          v-for="group in sections"
          :key="group.section"
          :href="`#${sectionId(group.section)}`"
          class="flex min-h-6 items-center text-text-muted hover:text-text"
        >{{ group.section }}</a>
      </nav>
    </div>
  </div>
</template>
