<script setup lang="ts">
/**
 * A menu item's words, with the reason below them while the item is unavailable. The reason is part
 * of the item, so it is read with it and shown on touch screens, where nothing appears on hover.
 * `data-reason` makes the menu item mark itself unavailable without fading the reason.
 */
const props = defineProps<{ reason?: string }>()
</script>

<template>
  <span><slot /><span
    v-if="props.reason"
    data-reason
    class="block text-2xs text-text-muted"
  >{{ props.reason }}</span></span>
</template>
