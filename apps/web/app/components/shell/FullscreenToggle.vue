<script setup lang="ts">
import { Maximize, Minimize } from '@lucide/vue'
import { useFullscreen } from '@vueuse/core'

/**
 * Toggles the Fullscreen API on the whole document. Browsers without it (notably iPhone Safari)
 * get a disabled button with an explanation instead of a control that silently does nothing.
 */
const { isSupported, isFullscreen, toggle } = useFullscreen()
</script>

<template>
  <IconButton
    :label="isFullscreen ? 'Exit full screen' : 'Enter full screen'"
    :icon="isFullscreen ? Minimize : Maximize"
    variant="outline"
    size="icon-lg"
    :disabled-reason="isSupported ? undefined : 'This browser does not support full screen mode.'"
    @click="toggle"
  />
</template>
