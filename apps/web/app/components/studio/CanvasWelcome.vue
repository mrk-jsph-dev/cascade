<script setup lang="ts">
import { LayoutTemplate, Upload } from '@lucide/vue'
import { useTemplateRef } from 'vue'
import { toast } from 'vue-sonner'
import { Button } from '~/components/ui/button'
import { formatKeys } from '~/composables/useShortcuts'

/**
 * What an empty canvas says: how to start, and three other ways in (a template, a file, the help).
 * It has no frame, and the canvas under it stays live, so drawing can start anywhere, also on top
 * of these words. The first item replaces them.
 */
const props = defineProps<{ compact: boolean }>()

const workspace = useWorkspace()
const fileInput = useTemplateRef<HTMLInputElement>('fileInput')

async function onFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const project = await workspace.importFile(file)
  if (project) {
    await navigateTo(`/app/p/${encodeURIComponent(project.id)}/design`)
    return
  }
  const error = workspace.importError.value
  if (error) toast.error(`Could not import ${error.fileName}.`, { description: error.message })
}
</script>

<template>
  <div
    class="pointer-events-none absolute inset-0 grid place-items-center p-4"
    data-testid="canvas-empty"
  >
    <section
      aria-labelledby="canvas-welcome-title"
      class="grid w-[min(460px,100%)] justify-items-center gap-3 text-center"
    >
      <h2
        id="canvas-welcome-title"
        class="text-2xl font-semibold text-text"
      >
        Draw your system
      </h2>
      <p class="text-base text-balance text-text-muted">
        <template v-if="props.compact">
          Tap Draw for a box or an arrow, or Add for a database, a service and more.
        </template>
        <template v-else>
          Pick a tool and drag. Press <kbd class="rounded border border-line bg-panel px-1.5 font-mono text-sm text-text">{{ formatKeys('/').join('') }}</kbd> to add a database, a cloud service, a deploy stage and more.
        </template>
      </p>
      <p class="text-sm text-text-muted">
        Boxes can stay plain. Say what they are when you are ready.
      </p>
      <div class="flex flex-wrap justify-center gap-1 pt-2">
        <Button
          variant="ghost"
          class="pointer-events-auto"
          as-child
        >
          <NuxtLink to="/templates">
            <LayoutTemplate aria-hidden="true" /> Start from a template
          </NuxtLink>
        </Button>
        <DisabledReason :reason="workspace.busy.value ? 'Importing…' : undefined">
          <template #default="{ describedBy }">
            <Button
              variant="ghost"
              class="pointer-events-auto"
              :disabled="workspace.busy.value"
              :aria-describedby="describedBy"
              @click="fileInput?.click()"
            >
              <Upload aria-hidden="true" /> Import a file
            </Button>
          </template>
        </DisabledReason>
        <input
          ref="fileInput"
          type="file"
          accept=".json,application/json"
          class="sr-only"
          tabindex="-1"
          aria-hidden="true"
          @change="onFileChange"
        >
      </div>
    </section>
  </div>
</template>
