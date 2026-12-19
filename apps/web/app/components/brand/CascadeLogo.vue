<script setup lang="ts">
withDefaults(defineProps<{ withWordmark?: boolean }>(), { withWordmark: true })
</script>

<template>
  <span class="inline-flex items-center gap-2">
    <svg
      viewBox="0 0 100 100"
      class="size-8 shrink-0"
      aria-hidden="true"
    >
      <rect
        x="13"
        y="14"
        width="34"
        height="34"
        rx="10"
        fill="var(--cascade-mint)"
      />
      <path
        d="M47 31h15c11 0 19 8 19 19v5"
        fill="none"
        stroke="var(--cascade-mint)"
        stroke-width="9"
        stroke-linecap="round"
      />
      <rect
        x="64"
        y="53"
        width="34"
        height="34"
        rx="10"
        fill="var(--cascade-brand-sage)"
      />
      <path
        d="M30 48v13c0 11 9 19 20 19h14"
        fill="none"
        stroke="var(--cascade-brand-sage)"
        stroke-width="9"
        stroke-linecap="round"
      />
    </svg>
    <span
      v-if="withWordmark"
      class="text-xl font-semibold tracking-tight text-text"
    >Cascade</span>
  </span>
</template>
