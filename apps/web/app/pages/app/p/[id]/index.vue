<script setup lang="ts">
// A project's address without a mode opens it in Design mode.
const route = useRoute()
await navigateTo(`/app/p/${encodeURIComponent(String(route.params.id))}/design`, { replace: true })
</script>

<template>
  <div />
</template>
