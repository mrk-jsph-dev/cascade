<script setup lang="ts">
import { computed, ref } from 'vue'
import { DOCS_PAGES, DOCS_SECTIONS } from '~/docs/pages'

/**
 * Side navigation of the documentation: every registered page by section, with a filter on the
 * page titles and summaries. The filter only hides links; with no match it says so, and the
 * prerendered page lists everything.
 */
const query = ref('')
const matches = (text: string) => text.toLowerCase().includes(query.value.trim().toLowerCase())
const sections = computed(() => DOCS_SECTIONS
  .map(section => ({ section, pages: DOCS_PAGES.filter(p => p.section === section && (matches(p.title) || matches(p.summary))) }))
  .filter(group => group.pages.length > 0))
const LINK = 'block rounded-sm border-l-2 border-transparent px-2.5 py-1.5 text-text-muted hover:text-text aria-[current=page]:border-mint aria-[current=page]:bg-mint/10 aria-[current=page]:font-semibold aria-[current=page]:text-mint'
</script>

<template>
  <nav
    aria-label="Documentation"
    class="grid content-start gap-4 text-sm"
  >
    <label class="grid">
      <span class="sr-only">Find a guide</span>
      <input
        v-model="query"
        type="search"
        placeholder="Find a guide"
        class="h-10 w-full rounded-md border border-control-border bg-panel px-3 text-sm text-text placeholder:text-text-muted"
      >
    </label>
    <NuxtLink
      to="/docs"
      :class="LINK"
    >
      All documentation
    </NuxtLink>
    <div
      v-for="group in sections"
      :key="group.section"
      class="grid gap-0.5"
    >
      <p class="px-2.5 pb-1 text-2xs font-semibold tracking-widest text-text-muted uppercase">
        {{ group.section }}
      </p>
      <NuxtLink
        v-for="link in group.pages"
        :key="link.path"
        :to="link.path"
        :class="LINK"
      >
        {{ link.title }}
      </NuxtLink>
    </div>
    <!-- A plain link: the file is part of the built site, not a route. -->
    <a
      href="/third-party-notices.txt"
      :class="LINK"
    >Third-party notices</a>
    <!-- Always rendered so screen readers announce the message when it appears. -->
    <p
      class="px-2.5 text-text-muted empty:hidden"
      role="status"
    >
      <template v-if="sections.length === 0">
        No guide matches “{{ query.trim() }}”.
      </template>
    </p>
  </nav>
</template>
