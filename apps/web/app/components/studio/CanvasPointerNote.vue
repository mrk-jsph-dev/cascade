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
      <li>A drag on empty canvas selects a box of components; it does not pan.</li>
      <li>To pan, hold Space and drag, drag with the middle or right button, or use the Pan tool (H). The wheel zooms.</li>
      <li>Shift or {{ formatKeys('mod+a')[0] }} and click adds a component to the selection.</li>
      <li>On touch, a one-finger drag pans and a tap selects one item; box and multiple selection are not available.</li>
      <li>Letter keys follow the character a key types, so some keyboard layouts may not have them.</li>
    </ul>
  </section>
</template>
