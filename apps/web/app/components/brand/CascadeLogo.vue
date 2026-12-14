<script setup lang="ts">
// Cascade mark: three stacked, offset chevrons, a stream passing through successive stages.
// Inline SVG keeps it crisp at every size and colorable through `currentColor`.
withDefaults(defineProps<{ withWordmark?: boolean }>(), { withWordmark: true })
</script>

<template>
  <span class="inline-flex items-center gap-2.5 text-mint">
    <svg
      viewBox="0 0 32 32"
      class="size-8 shrink-0"
      fill="none"
      stroke="currentColor"
      stroke-width="2.25"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M6 8 16 13l10-5" />
      <path
        d="M6 15.5 16 20.5l10-5"
        opacity="0.75"
      />
      <path
        d="M6 23 16 28l10-5"
        opacity="0.5"
      />
      <path d="M16 4v24" />
    </svg>
    <span
      v-if="withWordmark"
      class="text-xl font-semibold tracking-tight text-text"
    >Cascade</span>
  </span>
</template>
