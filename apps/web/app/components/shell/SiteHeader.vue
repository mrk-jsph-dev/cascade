<script setup lang="ts">
import { Settings } from '@lucide/vue'

/**
 * Header for pages outside a project (workspace, new project, templates, docs): brand, the main
 * navigation and page-level actions. Inside a project the studio's AppHeader takes its place.
 * NuxtLink marks the current page with aria-current="page", which also drives the active style.
 * On a page nested under a link's route (a docs page under the /docs parent route) the link is not
 * the current page; vue-router still gives it router-link-active, which highlights the section.
 * Settings is an icon link after the page actions, as in the studio's AppHeader.
 */
const LINKS = [
  { to: '/app', label: 'Projects' },
  { to: '/templates', label: 'Templates' },
  { to: '/docs', label: 'Docs' },
]
</script>

<template>
  <header class="flex h-[64px] shrink-0 items-center gap-3 border-b border-line bg-canvas px-3 sm:gap-8 sm:px-8">
    <NuxtLink
      to="/"
      class="rounded-md"
      aria-label="Cascade home"
    >
      <!-- Below the sm breakpoint only the mark is shown, so the header fits a 320 px viewport;
           the link's aria-label names it either way. -->
      <CascadeLogo
        :with-wordmark="false"
        class="sm:hidden"
      />
      <CascadeLogo class="max-sm:hidden" />
    </NuxtLink>
    <nav
      aria-label="Main"
      class="flex h-full items-stretch gap-1 sm:gap-3"
    >
      <NuxtLink
        v-for="link in LINKS"
        :key="link.to"
        :to="link.to"
        class="-mb-px flex items-center border-b-2 border-transparent px-1.5 text-sm text-text-muted hover:text-text aria-[current=page]:border-mint aria-[current=page]:font-medium aria-[current=page]:text-mint [&.router-link-active]:border-mint [&.router-link-active]:font-medium [&.router-link-active]:text-mint"
      >
        {{ link.label }}
      </NuxtLink>
    </nav>
    <div class="ml-auto flex items-center gap-2">
      <slot name="actions" />
      <IconButton
        label="Settings"
        :icon="Settings"
        to="/app/settings"
      />
    </div>
  </header>
</template>
