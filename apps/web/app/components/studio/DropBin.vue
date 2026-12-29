<script setup lang="ts">
/**
 * The bin that waits above the tools while something is dragged. Its lid opens when the pointer is
 * over it, and letting go there deletes what is held. Only a second way to delete: the Delete key
 * and the menu do the same.
 */
const props = defineProps<{
  near: boolean
  /** How many items just went into it. */
  removed?: number
}>()
</script>

<template>
  <div
    class="bin pointer-events-none absolute left-1/2 z-6 grid size-14 place-items-center rounded-full"
    :class="{ near: props.near, full: props.removed }"
    aria-hidden="true"
    data-testid="bin"
  >
    <svg
      viewBox="0 0 24 24"
      class="size-6 overflow-visible"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <g class="lid">
        <path d="M3.5 6h17" />
        <path d="M9 6V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V6" />
      </g>
      <path d="M5.5 9l.9 10.2A2 2 0 0 0 8.4 21h7.2a2 2 0 0 0 2-1.8L18.5 9" />
      <path d="M10 12.5v5M14 12.5v5" />
    </svg>
    <span
      v-if="props.removed"
      class="count absolute bottom-full mb-1 rounded-full bg-text px-2.5 py-1 text-xs font-medium whitespace-nowrap text-panel"
    >{{ props.removed }} removed</span>
  </div>
</template>

<style scoped>
.bin {
  bottom: calc(var(--controls-height) + 2.75rem);
  translate: -50% 0;
  color: var(--color-text-muted);
  background: color-mix(in srgb, var(--color-panel) 92%, transparent);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--color-text) 8%, transparent), 0 8px 24px -8px color-mix(in srgb, var(--color-text) 22%, transparent);
  transition:
    scale var(--cascade-duration-base) var(--cascade-ease-out),
    color var(--cascade-duration-fast) var(--cascade-ease-out),
    background-color var(--cascade-duration-fast) var(--cascade-ease-out);
  animation: bin-in var(--cascade-duration-base) var(--cascade-ease-out);
}
.bin.near {
  scale: 1.2;
  color: var(--color-failure);
  background: var(--color-panel);
}

.lid {
  transform-box: view-box;
  transform-origin: 20px 6px;
  transition: transform var(--cascade-duration-base) var(--cascade-ease-out);
}
.near .lid {
  transform: translateY(-2px) rotate(24deg);
}

/* It swallows, and the lid falls shut. */
.bin.full {
  color: var(--color-text);
  animation: bin-swallow 420ms var(--cascade-ease-out);
}
.full .lid {
  transition-delay: 160ms;
}
.count {
  animation: count-in 300ms var(--cascade-ease-out) 120ms backwards;
}

@keyframes bin-in {
  from {
    opacity: 0;
    translate: -50% 12px;
  }
}
@keyframes bin-swallow {
  0% { scale: 1.2; }
  45% { scale: 1.32 1.12; }
  70% { scale: 0.94 1.06; }
}
@keyframes count-in {
  from {
    opacity: 0;
    translate: 0 8px;
  }
}
</style>
