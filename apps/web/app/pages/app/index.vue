<script setup lang="ts">
// Workspace: every project stored in this browser, with create, import, export, duplicate and
// delete. Imports accept a project or backup file, picked with the button or dropped anywhere on
// the page; an imported project opens, a restored backup stays on the listing.
import { ChevronDown, Layers, Plus, Upload } from '@lucide/vue'
import { useDropZone } from '@vueuse/core'
import { MAX_IMPORT_BYTES } from '@cascade/model'
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import type { ProjectRecord } from '~/persistence/db'
import { Button } from '~/components/ui/button'
import { EXAMPLE_DOCUMENT } from '~/landing/exampleDocument'

useSeoMeta({ title: 'Projects · Cascade' })

// The menu's code would put the page over its JavaScript budget, so it downloads when it is asked for.
const NewProjectMenu = lazyDialog('The new project menu', () => import('~/components/project/NewProjectMenu.vue'))
const menuAsked = ref(false)
const menuReady = ref(false)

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
      <div class="flex flex-wrap items-end gap-4 border-b border-line pb-8">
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
        <!-- One click starts with the architecture; the arrow beside it offers the cloud design too. -->
        <div
          v-if="status !== 'unavailable'"
          class="flex"
        >
          <Button
            size="lg"
            class="rounded-r-none"
            as-child
          >
            <NuxtLink to="/app/sketch">
              <Plus aria-hidden="true" />
              New project
            </NuxtLink>
          </Button>
          <Button
            v-if="!menuReady"
            size="lg"
            class="ml-px rounded-l-none px-2.5"
            aria-label="Choose what the new project starts with"
            aria-haspopup="menu"
            aria-expanded="false"
            @click="menuAsked = true"
          >
            <ChevronDown aria-hidden="true" />
          </Button>
          <NewProjectMenu
            v-if="menuAsked"
            @ready="menuReady = true"
            @close="menuAsked = false"
          />
        </div>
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
        class="grid overflow-hidden rounded-md border border-line md:grid-cols-2"
      >
        <div class="grid content-center gap-4 p-6 sm:p-10">
          <h2
            id="empty-title"
            class="text-3xl font-semibold tracking-tight text-text"
          >
            No projects yet.
          </h2>
          <p class="max-w-md text-base text-text-muted">
            Start with New project above, or explore a template to see how components and
            connections work together. You can also drop a .cascade.json file (up to {{ maxImportMb }} MB)
            or a Cascade backup anywhere on this page.
          </p>
          <div class="flex flex-wrap gap-3">
            <Button
              size="lg"
              variant="outline"
              as-child
            >
              <NuxtLink to="/templates">
                <Layers aria-hidden="true" />
                Browse templates
              </NuxtLink>
            </Button>
          </div>
        </div>
        <div class="aspect-[2/1] border-t border-line p-4 md:aspect-auto md:min-h-80 md:border-t-0 md:border-l">
          <ArchitecturePreview :document="EXAMPLE_DOCUMENT" />
        </div>
      </section>
      <div
        v-else
        class="grid border-y border-line"
      >
        <ul
          aria-label="Projects"
          class="grid divide-y divide-line"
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
      </div>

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
      v-model:open="deleteOpen"
      :title="`Delete “${pendingDelete?.name ?? ''}”?`"
      description="The project and its saved versions are removed from this browser. Export it first if you may need it again."
      confirm-label="Delete project"
      destructive
      @confirm="confirmDelete"
    />
  </div>
</template>
