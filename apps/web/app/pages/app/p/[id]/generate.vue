<script setup lang="ts">
import { toast } from 'vue-sonner'

// Code scaffold export and simulation were retired. Saved links and bookmarks to their addresses
// open the project's canvas and say so. The notice waits for the Design page to finish rendering:
// on a full page load this page runs before the app's Toaster has mounted, and vue-sonner drops
// toasts raised before a Toaster subscribes.
definePageMeta({ alias: '/app/p/:id/simulate' })
const route = useRoute()
const simulated = route.path.replace(/\/$/, '').endsWith('/simulate')
useNuxtApp().hooks.hookOnce('page:finish', () => {
  toast.info(simulated
    ? 'Simulation is no longer available. Your design is unchanged. Record how fast, reliable or secure it must be under Requirements.'
    : 'Code scaffold export is no longer available. Use Generate plan to export the technical plan package.', { id: 'page-retired' })
})
await navigateTo(`/app/p/${encodeURIComponent(String(route.params.id))}/design`, { replace: true })
</script>

<template>
  <div />
</template>
