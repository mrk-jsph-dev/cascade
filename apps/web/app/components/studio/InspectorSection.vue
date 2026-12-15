<script setup lang="ts">
/** A titled group of inspector rows, separated from the previous group by a divider. */
const props = defineProps<{ title: string }>()
</script>

<template>
  <section class="grid gap-1 border-t border-line pt-4 first:border-t-0 first:pt-0">
    <h3 class="mb-1 text-base font-semibold text-text">
      {{ props.title }}
    </h3>
    <slot />
  </section>
</template>
