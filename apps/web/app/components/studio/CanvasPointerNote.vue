<script setup lang="ts">
import { formatKeys } from '~/composables/useShortcuts'

/** The canvas pointer gestures, shown in the shortcut sheet while the Design page is open. */
</script>

<template>
  <section
    aria-labelledby="canvas-gestures"
    data-testid="canvas-gestures"
  >
    <h3
      id="canvas-gestures"
      class="mb-2 text-2xs font-semibold tracking-wide text-text-muted uppercase"
    >
      Canvas pointer
    </h3>
    <ul class="grid list-disc gap-1 pl-4 text-xs text-text">
      <li>Double-click empty canvas to add text there.</li>
      <li>A drag on empty canvas selects what is in the box; it does not pan.</li>
      <li>Hold {{ formatKeys('alt+a')[0] }} while you drag to leave a copy, or {{ formatKeys('mod+a')[0] }} to move without the grid.</li>
      <li>Scroll to move around, with Shift to move sideways. Pinch, or hold {{ formatKeys('mod+a')[0] }} and scroll, to zoom.</li>
      <li>You can also hold Space and drag, drag with the middle or right button, or use the Hand tool (H) to move around.</li>
      <li>Shift or {{ formatKeys('mod+a')[0] }} and click adds an item to the selection.</li>
      <li>On touch, a one-finger drag pans, a tap selects one item, and holding a finger on another adds it.</li>
      <li>Letter keys follow the character a key types, so some keyboard layouts may not have them.</li>
    </ul>
  </section>
</template>
