<script setup lang="ts">
import { computed } from 'vue'
import { DOCS_PAGES, DOCS_SECTIONS } from '~/docs/pages'

/**
 * Side navigation of a documentation page: every registered page by section. The template guides
 * are folded unless one of them is open.
 */
const FOLDED = 'Template guides'
const route = useRoute()
const unfolded = computed(() => DOCS_PAGES.some(p => p.section === FOLDED && p.path === route.path))
const sections = DOCS_SECTIONS.map(section => ({ section, pages: DOCS_PAGES.filter(p => p.section === section) }))
const LINK = 'block rounded-sm border-l-2 border-transparent px-2.5 py-1.5 text-text-muted hover:text-text aria-[current=page]:border-mint aria-[current=page]:bg-mint/10 aria-[current=page]:font-semibold aria-[current=page]:text-mint'
</script>

<template>
  <nav
    aria-label="Documentation"
    class="grid content-start gap-4 text-sm"
  >
    <NuxtLink
      to="/docs"
      :class="LINK"
    >
      All documentation
    </NuxtLink>
    <component
      :is="group.section === FOLDED ? 'details' : 'div'"
      v-for="group in sections"
      :key="group.section"
      class="grid gap-0.5"
      :open="group.section === FOLDED ? unfolded : undefined"
    >
      <component
        :is="group.section === FOLDED ? 'summary' : 'p'"
        class="px-2.5 pb-1 text-xs font-semibold text-text"
        :class="{ 'cursor-pointer': group.section === FOLDED }"
      >
        {{ group.section }}
      </component>
      <NuxtLink
        v-for="link in group.pages"
        :key="link.path"
        :to="link.path"
        :class="LINK"
      >
        {{ link.title }}
      </NuxtLink>
    </component>
  </nav>
</template>
