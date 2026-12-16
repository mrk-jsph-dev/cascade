<script setup lang="ts">
// Parent route of every /docs page. Nesting the pages under one route record lets vue-router
// match /docs for each of them, so the site header's Docs link carries router-link-active (the
// section highlight) on every docs page, not only on the index.
</script>

<template>
  <NuxtPage />
</template>
