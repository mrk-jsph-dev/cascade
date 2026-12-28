<script setup lang="ts">
import { createId } from '@cascade/model'
import { onMounted } from 'vue'

// `?start=cloud` and `?start=pipeline` begin with a page of that kind instead of an architecture page.
const { start: asked } = useRoute().query
const start = asked === 'cloud' || asked === 'pipeline' ? `&start=${asked}` : ''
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
