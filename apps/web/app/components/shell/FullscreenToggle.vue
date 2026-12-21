<script setup lang="ts">
import { Maximize, Minimize } from '@lucide/vue'
import { useFullscreen } from '@vueuse/core'

/**
 * Toggles the Fullscreen API on the whole document. Browsers without it (notably iPhone Safari)
 * get a disabled button with an explanation instead of a control that silently does nothing.
 */
const props = withDefaults(defineProps<{ variant?: 'outline' | 'ghost', size?: 'icon' | 'icon-lg' }>(), { variant: 'outline', size: 'icon-lg' })
const { isSupported, isFullscreen, toggle } = useFullscreen()
</script>

<template>
  <IconButton
    :label="isFullscreen ? 'Exit full screen' : 'Enter full screen'"
    :icon="isFullscreen ? Minimize : Maximize"
    :variant="props.variant"
    :size="props.size"
    :disabled-reason="isSupported ? undefined : 'This browser does not support full screen mode.'"
    @click="toggle"
  />
</template>
