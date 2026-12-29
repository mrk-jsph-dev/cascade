<script setup lang="ts">
// A project's short address opens its canvas.
const route = useRoute()
await navigateTo(`/app/p/${encodeURIComponent(String(route.params.id))}/design`, { replace: true })
</script>

<template>
  <div />
</template>
