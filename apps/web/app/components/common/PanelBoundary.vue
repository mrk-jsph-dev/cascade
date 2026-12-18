<script setup lang="ts">
import { RotateCcw } from '@lucide/vue'
import { Button } from '~/components/ui/button'

/**
 * Error boundary for one region of a page. An error thrown while rendering, in a lifecycle hook or
 * in an event handler of anything inside is caught here (Vue's errorCaptured, through
 * NuxtErrorBoundary): the region shows what failed and a "Try again" that re-renders it, while the
 * rest of the page, the open document and its autosave keep working. The message is rendered as
 * text only.
 */
const props = defineProps<{
  /** Name of the region, used in the message ("Inspector stopped working"). */
  label: string
}>()

function report(error: unknown): void {
  console.error(`${props.label} failed:`, error)
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
</script>

<template>
  <NuxtErrorBoundary @error="report">
    <slot />
    <template #error="{ error, clearError }">
      <StateMessage
        kind="error"
        :title="`${props.label} stopped working`"
        :description="`${message(error)} The rest of the page keeps working, and saving continues.`"
      >
        <template #actions>
          <Button
            variant="outline"
            size="sm"
            @click="clearError()"
          >
            <RotateCcw aria-hidden="true" />
            Try again
          </Button>
        </template>
      </StateMessage>
    </template>
  </NuxtErrorBoundary>
</template>
