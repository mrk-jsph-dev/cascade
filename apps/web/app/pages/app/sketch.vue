<script setup lang="ts">
import { createId } from '@cascade/model'
import { onMounted } from 'vue'

// `?start=cloud` begins with a cloud page instead of an architecture page.
const start = useRoute().query.start === 'cloud' ? '&start=cloud' : ''
onMounted(() => navigateTo(`/app/p/${createId()}/design?sketch=1${start}`, { replace: true }))
</script>

<template>
  <main
    id="main"
    class="grid min-h-dvh place-items-center bg-canvas"
  >
    <StateMessage
      kind="loading"
      title="Opening canvas…"
    />
  </main>
</template>
