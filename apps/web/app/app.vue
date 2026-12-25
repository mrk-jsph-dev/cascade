<script setup lang="ts">
import { Toaster } from '~/components/ui/sonner'
import { TooltipProvider } from '~/components/ui/tooltip'
import { useMotionAttribute } from '~/composables/useMotionPreference'
import 'vue-sonner/style.css'

// A single TooltipProvider shares the open/close delays across the app: after one tooltip
// opens, moving to a neighbour shows it immediately instead of waiting the full delay again.
useMotionAttribute()
useSiteLinkMeta()
</script>

<template>
  <TooltipProvider :delay-duration="300">
    <a
      href="#main"
      class="sr-only z-50 rounded-md bg-mint px-3 py-2 text-mint-ink focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
    >Skip to main content</a>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <ClientOnly>
      <ShortcutSheetHost />
    </ClientOnly>
    <Toaster
      position="bottom-right"
      theme="light"
    />
  </TooltipProvider>
</template>
