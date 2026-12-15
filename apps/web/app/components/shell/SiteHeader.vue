<script setup lang="ts">
/**
 * Header for pages outside a project (workspace, new project, templates): brand, the main
 * navigation and page-level actions. Inside a project the studio's AppHeader takes its place.
 * NuxtLink marks the current page with aria-current="page", which also drives the active style.
 */
const LINKS = [
  { to: '/app', label: 'Projects' },
  { to: '/templates', label: 'Templates' },
]
</script>

<template>
  <header class="flex h-16 shrink-0 items-center gap-8 border-b border-line bg-canvas px-5">
    <NuxtLink
      to="/"
      class="rounded-md"
      aria-label="Cascade home"
    >
      <CascadeLogo />
    </NuxtLink>
    <nav
      aria-label="Main"
      class="flex items-center gap-1"
    >
      <NuxtLink
        v-for="link in LINKS"
        :key="link.to"
        :to="link.to"
        class="rounded-md px-3 py-2 text-sm text-text-muted hover:text-text aria-[current=page]:bg-elevated aria-[current=page]:text-text"
      >
        {{ link.label }}
      </NuxtLink>
    </nav>
    <div class="ml-auto flex items-center gap-2">
      <slot name="actions" />
    </div>
  </header>
</template>
