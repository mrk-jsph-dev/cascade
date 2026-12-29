<script setup lang="ts">
// Workspace: every project stored in this browser, with create, import, export, duplicate and
// delete. Imports accept a project or backup file, picked with the button or dropped anywhere on
// the page; an imported project opens, a restored backup stays on the listing.
import { Plus, Upload } from '@lucide/vue'
import { useDropZone } from '@vueuse/core'
import { MAX_IMPORT_BYTES } from '@cascade/model'
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import type { ProjectRecord } from '~/persistence/db'
import { Button } from '~/components/ui/button'

useSeoMeta({ title: 'Projects · Cascade' })

// Its code would put the page over its JavaScript budget, so it downloads when it is asked for.
const ConfirmDialog = lazyDialog('The delete confirmation', () => import('~/components/common/ConfirmDialog.vue'))

const workspace = useWorkspace()
const { status, projects, busy, importError, restoreReport, reminder } = workspace

onMounted(() => workspace.refresh())

const fileInput = useTemplateRef<HTMLInputElement>('fileInput')
const main = useTemplateRef<HTMLElement>('main')

async function importFiles(files: File[] | FileList | null): Promise<void> {
  const file = files?.[0]
  if (!file) return
  const project = await workspace.importFile(file)
  if (project) await navigateTo(`/app/p/${encodeURIComponent(project.id)}/design`)
}

async function onFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  await importFiles(input.files)
  // Cleared so choosing the same file again fires another change event.
  input.value = ''
}

const { isOverDropZone } = useDropZone(main, {
  onDrop: files => importFiles(files),
  multiple: false,
  preventDefaultForUnhandled: true,
})

// The dialog closes before it emits confirm, so the target is kept separately from the open state.
const pendingDelete = ref<ProjectRecord | null>(null)
const deleteOpen = ref(false)
function askDelete(project: ProjectRecord): void {
  pendingDelete.value = project
  deleteOpen.value = true
}
async function confirmDelete(): Promise<void> {
  if (pendingDelete.value) await workspace.remove(pendingDelete.value)
}

const busyReason = computed(() => (busy.value ? 'Another operation is in progress.' : undefined))
const maxImportMb = MAX_IMPORT_BYTES / (1024 * 1024)
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-canvas">
    <SiteHeader />

    <main
      id="main"
      ref="main"
      class="relative mx-auto grid w-full max-w-[1296px] flex-1 content-start gap-8 px-5 py-10 sm:px-8 sm:py-14"
    >
      <div class="flex flex-wrap items-end gap-4">
        <div class="mr-auto grid gap-3">
          <h1 class="text-4xl font-semibold tracking-tight text-text sm:text-5xl">
            Projects
          </h1>
          <p class="text-base text-text-muted">
            Saved in this browser only. Nothing is uploaded.
          </p>
        </div>
        <DisabledReason :reason="status === 'unavailable' ? 'Browser storage is unavailable.' : busyReason">
          <template #default="{ describedBy }">
            <Button
              size="lg"
              variant="outline"
              :disabled="status === 'unavailable' || busy"
              :aria-describedby="describedBy"
              @click="fileInput?.click()"
            >
              <Upload aria-hidden="true" />
              Import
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
          v-if="status !== 'unavailable'"
          size="lg"
          as-child
        >
          <NuxtLink to="/app/sketch">
            <Plus aria-hidden="true" />
            New project
          </NuxtLink>
        </Button>
        <DisabledReason
          v-else
          reason="Browser storage is unavailable."
        >
          <template #default="{ describedBy }">
            <Button
              size="lg"
              disabled
              :aria-describedby="describedBy"
            >
              <Plus aria-hidden="true" />
              New project
            </Button>
          </template>
        </DisabledReason>
      </div>

      <BackupReminder
        v-if="reminder && status === 'ready'"
        :reminder="reminder"
        :busy="busy"
        @backup="workspace.backupAll()"
        @later="workspace.snoozeReminder()"
      />

      <ImportReport
        :error="importError"
        :report="restoreReport"
        @dismiss="importError = null; restoreReport = null"
      />

      <StateMessage
        v-if="status === 'loading'"
        kind="loading"
        title="Loading projects…"
      />
      <StateMessage
        v-else-if="status === 'unavailable'"
        kind="unsupported"
        title="Browser storage is unavailable"
        description="Cascade saves projects in this browser's IndexedDB, which is disabled here (for example by a private browsing mode or a site-data setting). Allow site data for this site and reload."
      />
      <section
        v-else-if="projects.length === 0"
        aria-labelledby="empty-title"
        class="grid justify-items-center gap-3 rounded-xl border border-dashed border-control-border px-6 py-16 text-center"
      >
        <h2
          id="empty-title"
          class="text-xl font-semibold text-text"
        >
          Nothing here yet
        </h2>
        <p class="max-w-md text-base text-text-muted">
          Open an empty canvas and draw, or start from a template. You can also drop a project file
          or a backup here (up to {{ maxImportMb }} MB).
        </p>
        <Button
          class="mt-2"
          variant="outline"
          as-child
        >
          <NuxtLink to="/templates">
            Browse templates
          </NuxtLink>
        </Button>
      </section>
      <ul
        v-else
        aria-label="Projects"
        class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-6"
      >
        <li
          v-for="project in projects"
          :key="project.id"
        >
          <ProjectCard
            :project="project"
            :busy="busy"
            :preview="() => workspace.preview(project.id)"
            @export="workspace.exportProject(project)"
            @duplicate="workspace.duplicate(project)"
            @delete="askDelete(project)"
          />
        </li>
      </ul>

      <div
        v-if="isOverDropZone"
        class="pointer-events-none absolute inset-2 grid place-items-center rounded-xl border-2 border-dashed border-mint bg-canvas/90"
        aria-hidden="true"
      >
        <p class="text-base font-semibold text-mint">
          Drop to import the file
        </p>
      </div>
    </main>

    <ConfirmDialog
      v-if="pendingDelete"
      v-model:open="deleteOpen"
      :title="`Delete “${pendingDelete?.name ?? ''}”?`"
      description="The project and its saved versions are removed from this browser. Export it first if you may need it again."
      confirm-label="Delete project"
      destructive
      @confirm="confirmDelete"
    />
  </div>
</template>
