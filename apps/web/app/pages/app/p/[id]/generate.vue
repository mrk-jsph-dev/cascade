<script setup lang="ts">
import { toast } from 'vue-sonner'

// Code scaffold export was retired. Saved links and bookmarks to this address open the project in
// Design mode, where "Generate plan" exports the technical plan package instead. The notice waits
// for the Design page to finish rendering: on a full page load this page runs before the app's
// Toaster has mounted, and vue-sonner drops toasts raised before a Toaster subscribes.
const route = useRoute()
useNuxtApp().hooks.hookOnce('page:finish', () => {
  toast.info('Code scaffold export is no longer available. Use Generate plan to export the technical plan package.', { id: 'scaffold-retired' })
})
await navigateTo(`/app/p/${encodeURIComponent(String(route.params.id))}/design`, { replace: true })
</script>

<template>
  <div />
</template>
