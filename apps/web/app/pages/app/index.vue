<script setup lang="ts">
// Workspace: every project stored in this browser, with create, import, export, duplicate and
// delete. Imports accept a file picked with the button or dropped anywhere on the page.
import { FilePlus2, FileUp, LayoutTemplate, X } from '@lucide/vue'
import { useDropZone } from '@vueuse/core'
import { MAX_IMPORT_BYTES } from '@cascade/model'
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import type { ProjectRecord } from '~/persistence/db'
import { Button } from '~/components/ui/button'

useSeoMeta({ title: 'Projects · Cascade' })

const workspace = useWorkspace()
const { status, projects, estimate, busy, importError } = workspace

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

const deleteAllOpen = ref(false)
const DELETE_ALL_PHRASE = 'delete all'

const busyReason = computed(() => (busy.value ? 'Another operation is in progress.' : undefined))
const maxImportMb = MAX_IMPORT_BYTES / (1024 * 1024)
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-canvas">
    <SiteHeader />

    <main
      id="main"
      ref="main"
      class="relative mx-auto grid w-full max-w-6xl flex-1 content-start gap-8 px-6 py-10"
    >
      <div class="flex flex-wrap items-end gap-4">
        <div class="mr-auto grid gap-1">
          <h1 class="text-xl font-semibold text-text">
            Projects
          </h1>
          <p class="text-sm text-text-muted">
            Saved in this browser only. Nothing is uploaded.
          </p>
        </div>
        <DisabledReason :reason="status === 'unavailable' ? 'Browser storage is unavailable.' : busyReason">
          <template #default="{ describedBy }">
            <Button
              variant="outline"
              :disabled="status === 'unavailable' || busy"
              :aria-describedby="describedBy"
              @click="fileInput?.click()"
            >
              <FileUp aria-hidden="true" />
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
          as-child
        >
          <NuxtLink to="/app/new">
            <FilePlus2 aria-hidden="true" />
            New project
          </NuxtLink>
        </Button>
        <DisabledReason
          v-else
          reason="Browser storage is unavailable."
        >
          <template #default="{ describedBy }">
            <Button
              disabled
              :aria-describedby="describedBy"
            >
              <FilePlus2 aria-hidden="true" />
              New project
            </Button>
          </template>
        </DisabledReason>
      </div>

      <section
        v-if="importError"
        role="alert"
        aria-labelledby="import-error-title"
        class="grid gap-2 rounded-lg border border-failure/60 bg-failure/10 p-4"
      >
        <div class="flex items-start gap-3">
          <h2
            id="import-error-title"
            class="mr-auto text-sm font-semibold text-text"
          >
            Could not import {{ importError.fileName }}
          </h2>
          <IconButton
            label="Dismiss import error"
            :icon="X"
            size="icon-sm"
            @click="importError = null"
          />
        </div>
        <p class="text-sm text-text">
          {{ importError.message }}
        </p>
        <ul
          v-if="importError.issues.length > 1"
          class="grid list-disc gap-1 pl-5 text-xs text-text-muted"
        >
          <li
            v-for="issue in importError.issues.slice(1, 6)"
            :key="`${issue.path}:${issue.message}`"
          >
            {{ issue.message }}
          </li>
        </ul>
      </section>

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
      <StateMessage
        v-else-if="projects.length === 0"
        kind="empty"
        title="No projects yet"
        :description="`Start from a template, create a blank project, or drop a .cascade.json file (up to ${maxImportMb} MB) anywhere on this page.`"
      >
        <template #actions>
          <Button as-child>
            <NuxtLink to="/templates">
              <LayoutTemplate aria-hidden="true" />
              Browse templates
            </NuxtLink>
          </Button>
          <Button
            variant="outline"
            as-child
          >
            <NuxtLink to="/app/new">
              <FilePlus2 aria-hidden="true" />
              Blank project
            </NuxtLink>
          </Button>
        </template>
      </StateMessage>
      <ul
        v-else
        aria-label="Projects"
        class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        <li
          v-for="project in projects"
          :key="project.id"
        >
          <ProjectCard
            :project="project"
            :busy="busy"
            @export="workspace.exportProject(project)"
            @duplicate="workspace.duplicate(project)"
            @delete="askDelete(project)"
          />
        </li>
      </ul>

      <section
        v-if="status === 'ready'"
        aria-labelledby="storage-title"
        class="grid gap-4 rounded-xl border border-line bg-panel p-5 md:grid-cols-[1fr_auto] md:items-end"
      >
        <div class="grid gap-3">
          <h2
            id="storage-title"
            class="text-sm font-semibold text-text"
          >
            Storage
          </h2>
          <StorageMeter :estimate="estimate" />
        </div>
        <DisabledReason :reason="projects.length === 0 ? 'There are no projects to delete.' : busyReason">
          <template #default="{ describedBy }">
            <Button
              variant="outline"
              class="text-failure"
              :disabled="projects.length === 0 || busy"
              :aria-describedby="describedBy"
              @click="deleteAllOpen = true"
            >
              Delete all projects…
            </Button>
          </template>
        </DisabledReason>
      </section>

      <div
        v-if="isOverDropZone"
        class="pointer-events-none absolute inset-2 grid place-items-center rounded-xl border-2 border-dashed border-mint bg-canvas/90"
        aria-hidden="true"
      >
        <p class="text-base font-semibold text-mint">
          Drop to import the project
        </p>
      </div>
    </main>

    <ConfirmDialog
      v-model:open="deleteOpen"
      :title="`Delete “${pendingDelete?.name ?? ''}”?`"
      description="The project and its saved revisions are removed from this browser. Export it first if you may need it again."
      confirm-label="Delete project"
      destructive
      @confirm="confirmDelete"
    />
    <ConfirmDialog
      v-model:open="deleteAllOpen"
      title="Delete all projects?"
      :description="`Every project and revision stored by Cascade in this browser is removed. This cannot be undone. Type “${DELETE_ALL_PHRASE}” to confirm.`"
      confirm-label="Delete all projects"
      :confirm-text="DELETE_ALL_PHRASE"
      destructive
      @confirm="workspace.removeAll()"
    />
  </div>
</template>
