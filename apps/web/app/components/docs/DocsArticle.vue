<script setup lang="ts">
import { computed } from 'vue'
import { DOCS_PAGES } from '~/docs/pages'

/**
 * Frame of a documentation page: site header, the side navigation, a breadcrumb and the article. Title,
 * meta description, search breadcrumb and the previous/next links come from the docs registry by the
 * page's path, so pages contain only their body. Body elements get their typography from the scoped `:deep`
 * rules below instead of per-element utility classes.
 */
const props = defineProps<{ path: string }>()

const index = computed(() => DOCS_PAGES.findIndex(page => page.path === props.path))
const page = computed(() => {
  const found = DOCS_PAGES[index.value]
  if (!found) throw new Error(`${props.path} is not registered in app/docs/pages.ts.`)
  return found
})
const previous = computed(() => DOCS_PAGES[index.value - 1])
const next = computed(() => DOCS_PAGES[index.value + 1])

usePageSeo({
  title: () => `${page.value.seo?.title ?? page.value.title} · Cascade docs`,
  description: () => page.value.seo?.description ?? page.value.summary,
})
const { siteUrl } = useRuntimeConfig().public
useStructuredData(() => (siteUrl ? docsBreadcrumb(page.value, siteUrl) : undefined))
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-canvas">
    <SiteHeader />
    <div class="mx-auto grid w-full max-w-[1296px] gap-10 px-5 py-10 sm:px-8 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-12 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <!-- On a narrow screen the breadcrumb leads back to the list instead. -->
      <DocsNav class="max-md:hidden" />
      <main
        id="main"
        class="grid min-w-0 content-start gap-8"
      >
        <nav
          aria-label="Breadcrumb"
          class="-mb-6 text-xs text-text-muted"
        >
          <ol class="flex flex-wrap gap-1">
            <li>
              <NuxtLink
                to="/docs"
                class="hover:text-text hover:underline"
              >Documentation</NuxtLink>
            </li>
            <li aria-hidden="true">
              /
            </li>
            <li>{{ page.section }}</li>
          </ol>
        </nav>
        <article class="docs-prose min-w-0 max-w-3xl">
          <h1>{{ page.title }}</h1>
          <p class="docs-lead">
            {{ page.summary }}
          </p>
          <slot />
        </article>
        <nav
          aria-label="Previous and next page"
          class="flex max-w-3xl flex-wrap justify-between gap-4 border-t border-line pt-6 text-sm"
        >
          <NuxtLink
            v-if="previous"
            :to="previous.path"
            class="text-mint hover:underline"
          >
            <span aria-hidden="true">←</span> {{ previous.title }}
          </NuxtLink>
          <span v-else />
          <NuxtLink
            v-if="next"
            :to="next.path"
            class="text-mint hover:underline"
          >
            {{ next.title }} <span aria-hidden="true">→</span>
          </NuxtLink>
        </nav>
      </main>
    </div>
  </div>
</template>

<style scoped>
/* Colors use the --cascade-* tokens. Text sizes are px so reading text is 16 px whatever the
   root size; the Tailwind theme is declared with `@theme inline`, which inlines its values into
   utilities, so --text-* and most --color-* custom properties are not emitted and var()
   references to them would resolve to nothing. */
.docs-prose {
  color: var(--cascade-text-muted);
  font-size: 16px;
  line-height: 1.7;
}
.docs-prose :deep(h1) {
  color: var(--cascade-text);
  font-size: clamp(32px, 5vw, 44px);
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.1;
}
.docs-lead {
  margin-top: 0.75rem;
  font-size: 18px;
}
.docs-prose :deep(h2) {
  margin-top: 2.5rem;
  color: var(--cascade-text);
  font-size: 24px;
  font-weight: 600;
  letter-spacing: -0.01em;
  line-height: 1.25;
}
.docs-prose :deep(h3) {
  margin-top: 1.75rem;
  color: var(--cascade-text);
  font-size: 18px;
  font-weight: 600;
}
.docs-prose :deep(p),
.docs-prose :deep(ul),
.docs-prose :deep(ol),
.docs-prose :deep(dl),
.docs-prose :deep(table) {
  margin-top: 0.75rem;
}
.docs-prose :deep(ul) {
  list-style: disc;
  padding-left: 1.25rem;
}
.docs-prose :deep(ol) {
  list-style: decimal;
  padding-left: 1.25rem;
}
.docs-prose :deep(li + li) {
  margin-top: 0.375rem;
}
.docs-prose :deep(strong),
.docs-prose :deep(dt) {
  color: var(--cascade-text);
  font-weight: 600;
}
.docs-prose :deep(dd) {
  margin-bottom: 0.75rem;
}
.docs-prose :deep(a) {
  color: var(--cascade-mint);
  text-decoration: underline;
  text-underline-offset: 2px;
}
.docs-prose :deep(code) {
  border-radius: 0.25rem;
  background: var(--cascade-elevated);
  padding: 0.0625rem 0.3rem;
  color: var(--cascade-text);
  font-family: var(--font-mono);
  font-size: 0.85em;
}
.docs-prose :deep(kbd) {
  border: 1px solid var(--cascade-control-border);
  border-radius: 0.25rem;
  padding: 0 0.3rem;
  color: var(--cascade-text);
  font-family: var(--font-mono);
  font-size: 0.85em;
}
.docs-prose :deep(pre) {
  margin-top: 0.75rem;
  overflow-x: auto;
  border: 1px solid var(--cascade-line);
  border-radius: 0.5rem;
  background: var(--cascade-panel);
  padding: 0.75rem 1rem;
}
.docs-prose :deep(pre code) {
  background: none;
  padding: 0;
}
.docs-prose :deep(table) {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}
.docs-prose :deep(th),
.docs-prose :deep(td) {
  /* Long words wrap inside cells so a table fits a 320 px viewport without scrolling the page. */
  overflow-wrap: anywhere;
  border-bottom: 1px solid var(--cascade-line);
  padding: 0.5rem 0.75rem 0.5rem 0;
  text-align: left;
  vertical-align: top;
}
.docs-prose :deep(th) {
  color: var(--cascade-text);
  font-weight: 600;
}
</style>
