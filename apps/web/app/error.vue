<script setup lang="ts">
import type { NuxtError } from '#app'
import { FolderOpen, Home, RotateCcw } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { TooltipProvider } from '~/components/ui/tooltip'

// Page shown for an unknown address, or when an error escapes every panel boundary. Projects are
// stored separately from the page, so reloading or leaving loses nothing that was saved.
// Nuxt renders this page in place of app.vue, so the providers app.vue sets up (the tooltip
// provider the header's icon buttons need) are repeated here.
const props = defineProps<{ error: NuxtError }>()

const notFound = computed(() => props.error.statusCode === 404)
useSeoMeta({ title: () => (notFound.value ? 'Page not found · Cascade' : 'Something went wrong · Cascade') })

function reload(): void {
  window.location.reload()
}
</script>

<template>
  <TooltipProvider :delay-duration="300">
    <div class="flex min-h-dvh flex-col bg-canvas">
      <SiteHeader />
      <main
        id="main"
        class="grid flex-1 place-items-center px-6 py-10"
      >
        <NotFoundMessage
          v-if="notFound"
          title="Page not found"
          description="There is no page at this address."
        >
          <Button @click="clearError({ redirect: '/app' })">
            <FolderOpen aria-hidden="true" />
            Projects
          </Button>
          <Button
            variant="outline"
            @click="clearError({ redirect: '/' })"
          >
            <Home aria-hidden="true" />
            Home
          </Button>
        </NotFoundMessage>
        <StateMessage
          v-else
          title-tag="h1"
          kind="error"
          title="Something went wrong"
          :description="`${props.error.message || 'An unexpected error stopped this page.'} Your saved projects are not affected.`"
        >
          <template #actions>
            <Button @click="reload">
              <RotateCcw aria-hidden="true" />
              Reload
            </Button>
            <Button
              variant="outline"
              @click="clearError({ redirect: '/app' })"
            >
              <FolderOpen aria-hidden="true" />
              Projects
            </Button>
            <Button
              variant="outline"
              @click="clearError({ redirect: '/' })"
            >
              <Home aria-hidden="true" />
              Home
            </Button>
          </template>
        </StateMessage>
      </main>
    </div>
  </TooltipProvider>
</template>
