<script setup lang="ts">
import { createId } from '@cascade/model'
import { onMounted } from 'vue'

onMounted(() => navigateTo(`/app/p/${createId()}/design?sketch=1`, { replace: true }))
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
