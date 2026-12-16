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
  <header class="flex h-16 shrink-0 items-center gap-3 border-b border-line bg-canvas px-3 sm:gap-8 sm:px-5">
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
      class="flex items-center gap-1"
    >
      <NuxtLink
        v-for="link in LINKS"
        :key="link.to"
        :to="link.to"
        class="rounded-md px-2 py-2 text-sm text-text-muted sm:px-3 hover:text-text aria-[current=page]:bg-elevated aria-[current=page]:text-text [&.router-link-active]:bg-elevated [&.router-link-active]:text-text"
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
