<script setup lang="ts">
import { CircleHelp, LayoutTemplate, Upload } from '@lucide/vue'
import { useTemplateRef } from 'vue'
import { toast } from 'vue-sonner'
import { Button } from '~/components/ui/button'
import { shortcutSheetOpen } from '~/composables/useShortcuts'

/**
 * The empty canvas's welcome: one sentence on how to start, and the three other ways in (a
 * template, a file, the help). The canvas around it stays live, so the first component placed
 * from the tool island, a number key or a double-click replaces this card. Short notes point at
 * the controls the sentence names; they are hidden from assistive technology because the sentence
 * already says the same, and on a phone they are left out.
 */
/** `note` shows the pointer to the toolbar; it gives way to the editor's hint in the same place. */
const props = withDefaults(defineProps<{ compact: boolean, note?: boolean }>(), { note: true })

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
    <p
      v-if="!props.compact && props.note"
      class="welcome-note absolute top-[134px] left-1/2 -translate-x-1/2 xl:top-[74px]"
      aria-hidden="true"
    >
      ↑ Components and tools · keys 1 to 7
    </p>
    <p
      v-if="!props.compact"
      class="welcome-note absolute right-5 bottom-[100px]"
      aria-hidden="true"
    >
      Shortcuts and help ↓
    </p>
    <section
      aria-labelledby="canvas-welcome-title"
      class="pointer-events-auto grid w-[min(440px,100%)] justify-items-center gap-3 rounded-2xl float-surface px-8 py-8 text-center"
    >
      <h2
        id="canvas-welcome-title"
        class="text-2xl font-semibold text-text"
      >
        Start your architecture
      </h2>
      <p class="text-base text-text-muted">
        {{ props.compact
          ? 'Tap a tool below, then tap where the component goes.'
          : 'Pick a component in the toolbar, or press 1 to 7, then click where it goes.' }}
      </p>
      <div class="flex flex-wrap justify-center gap-2 pt-2">
        <Button
          variant="outline"
          size="lg"
          as-child
        >
          <NuxtLink to="/templates">
            <LayoutTemplate aria-hidden="true" /> Start from a template
          </NuxtLink>
        </Button>
        <DisabledReason :reason="workspace.busy.value ? 'Importing…' : undefined">
          <template #default="{ describedBy }">
            <Button
              variant="outline"
              size="lg"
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
        <Button
          variant="ghost"
          size="lg"
          @click="shortcutSheetOpen = true"
        >
          <CircleHelp aria-hidden="true" /> Help
        </Button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.welcome-note {
  font-size: 0.8125rem;
  color: var(--color-text-muted);
  white-space: nowrap;
}
</style>
