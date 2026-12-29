<script setup lang="ts">
// Settings: what Cascade stores in this browser (with a per-project breakdown), backup and
// import, the motion preference, the keyboard shortcut reference, and clearing all local data.
import { DatabaseBackup, FileUp, Keyboard, Trash2 } from '@lucide/vue'
import { usePreferredReducedMotion } from '@vueuse/core'
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { Button } from '~/components/ui/button'
import { Kbd } from '~/components/ui/kbd'
import { useMotionPreference, type MotionSetting } from '~/composables/useMotionPreference'
import { openShortcutSheet } from '~/composables/useShortcuts'
import { formatBytes } from '~/persistence/quota'

useSeoMeta({ title: 'Settings · Cascade' })

const workspace = useWorkspace({ usage: true })
const { status, projects, estimate, usage, openProjects, busy, importError, restoreReport, reminder } = workspace

onMounted(() => workspace.refresh())

const rows = computed(() => usage.value.map(entry => ({
  ...entry,
  // Data that earlier versions left with the project counts too; it goes when the project does.
  totalBytes: entry.documentBytes + entry.revisionBytes + entry.runBytes,
})))
const totals = computed(() => rows.value.reduce(
  (sum, row) => ({
    documentBytes: sum.documentBytes + row.documentBytes,
    revisionBytes: sum.revisionBytes + row.revisionBytes,
    totalBytes: sum.totalBytes + row.totalBytes,
  }),
  { documentBytes: 0, revisionBytes: 0, totalBytes: 0 },
))
const count = (value: number, one: string, many = `${one}s`) => `${value} ${value === 1 ? one : many}`

const fileInput = useTemplateRef<HTMLInputElement>('fileInput')

async function onFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // Cleared first so choosing the same file again fires another change event.
  input.value = ''
  if (!file) return
  const project = await workspace.importFile(file)
  if (project) await navigateTo(`/app/p/${encodeURIComponent(project.id)}/design`)
}

const unavailableReason = computed(() => (status.value === 'unavailable' ? 'Browser storage is unavailable.' : undefined))
const loadingReason = computed(() => (status.value === 'loading' ? 'Loading local data…' : undefined))
const busyReason = computed(() => (busy.value ? 'Another operation is in progress.' : undefined))
const backupReason = computed(() => unavailableReason.value ?? loadingReason.value
  ?? (projects.value.length === 0 ? 'There are no projects to back up.' : busyReason.value))
const importReason = computed(() => unavailableReason.value ?? loadingReason.value ?? busyReason.value)
const clearReason = computed(() => unavailableReason.value ?? loadingReason.value
  ?? ((openProjects.value ?? 0) > 0 ? 'A project is open for editing in another tab. Close it first.' : busyReason.value))

const motion = useMotionPreference()
const systemMotion = usePreferredReducedMotion()
const MOTION_OPTIONS: ReadonlyArray<{ value: MotionSetting, label: string, description: string }> = [
  { value: 'system', label: 'Match the system setting', description: 'Follows your device’s reduced-motion setting.' },
  { value: 'reduced', label: 'Reduce motion', description: 'Transitions and animations stop.' },
  { value: 'full', label: 'Full motion', description: 'Transitions and animations play even when the device asks for reduced motion.' },
]
const systemMotionText = computed(() => (systemMotion.value === 'reduce'
  ? 'Your device currently asks for reduced motion.'
  : 'Your device does not currently ask for reduced motion.'))

const clearOpen = ref(false)
const CLEAR_PHRASE = 'clear all data'

async function clearAll(): Promise<void> {
  // Clearing removes the stored preference but not this page's in-memory copy, which is reset to
  // the default to match. That writes the default back, exactly as the next page load would.
  if (await workspace.clearAll()) motion.setting.value = 'system'
}
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-canvas">
    <SiteHeader />

    <main
      id="main"
      class="mx-auto grid w-full max-w-4xl flex-1 content-start gap-8 px-5 py-10 sm:px-8 sm:py-14"
    >
      <div class="grid gap-3 border-b border-line pb-8">
        <h1 class="text-4xl font-semibold tracking-tight text-text sm:text-5xl">
          Settings
        </h1>
        <p class="text-base text-text-muted">
          For this browser only. Nothing is uploaded.
        </p>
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

      <div>
        <div class="grid min-w-0 content-start divide-y divide-line">
          <section
            id="local-data"
            aria-labelledby="data-title"
            class="grid scroll-mt-6 gap-4 py-8 first:pt-0"
          >
            <h2
              id="data-title"
              class="text-2xl font-semibold tracking-tight text-text"
            >
              Local data
            </h2>
            <StateMessage
              v-if="status === 'loading'"
              kind="loading"
              title="Measuring local data…"
            />
            <StateMessage
              v-else-if="status === 'unavailable'"
              kind="unsupported"
              title="Browser storage is unavailable"
              description="Cascade saves projects in this browser's IndexedDB, which is disabled here (for example by a private browsing mode or a site-data setting). Allow site data for this site and reload."
            />
            <template v-else>
              <StorageMeter :estimate="estimate" />
              <p
                v-if="rows.length === 0"
                class="text-xs text-text-muted"
              >
                No projects are stored in this browser.
              </p>
              <div
                v-else
                class="overflow-x-auto"
              >
                <table class="w-full text-xs">
                  <caption class="sr-only">
                    Storage used by each project
                  </caption>
                  <thead>
                    <tr class="border-b border-line text-left text-text-muted">
                      <th
                        scope="col"
                        class="py-2 pr-4 font-medium"
                      >
                        Project
                      </th>
                      <th
                        scope="col"
                        class="py-2 pr-4 text-right font-medium"
                      >
                        Document
                      </th>
                      <th
                        scope="col"
                        class="py-2 pr-4 text-right font-medium"
                      >
                        Versions
                      </th>
                      <th
                        scope="col"
                        class="py-2 text-right font-medium"
                      >
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="row in rows"
                      :key="row.projectId"
                      class="border-b border-line/60"
                    >
                      <th
                        scope="row"
                        class="max-w-64 truncate py-2 pr-4 text-left font-normal text-text"
                      >
                        {{ row.name }}
                      </th>
                      <td class="py-2 pr-4 text-right font-mono text-text-muted">
                        {{ formatBytes(row.documentBytes) }}
                      </td>
                      <td class="py-2 pr-4 text-right font-mono text-text-muted">
                        {{ formatBytes(row.revisionBytes) }}
                        <span class="font-sans">({{ row.revisionCount }})</span>
                      </td>
                      <td class="py-2 text-right font-mono text-text">
                        {{ formatBytes(row.totalBytes) }}
                      </td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr class="text-text">
                      <th
                        scope="row"
                        class="py-2 pr-4 text-left font-medium"
                      >
                        {{ count(rows.length, 'project') }}
                      </th>
                      <td class="py-2 pr-4 text-right font-mono">
                        {{ formatBytes(totals.documentBytes) }}
                      </td>
                      <td class="py-2 pr-4 text-right font-mono">
                        {{ formatBytes(totals.revisionBytes) }}
                      </td>
                      <td class="py-2 text-right font-mono">
                        {{ formatBytes(totals.totalBytes) }}
                      </td>
                    </tr>
                  </tfoot>
                </table>
                <p class="mt-2 text-2xs text-text-muted">
                  <template v-if="totals.totalBytes > totals.documentBytes + totals.revisionBytes">
                    Totals include data that an earlier version of Cascade left behind.
                  </template>
                  The browser's figure above also counts its own overhead, so it is larger.
                </p>
              </div>
            </template>
          </section>

          <section
            id="backup"
            aria-labelledby="backup-title"
            class="grid scroll-mt-6 gap-4 py-8 first:pt-0"
          >
            <div class="grid gap-1">
              <h2
                id="backup-title"
                class="text-2xl font-semibold tracking-tight text-text"
              >
                Backup and import
              </h2>
              <p class="text-xs text-text-muted">
                A backup holds the current version of every project, without its version history. It is one
                file, or several when there are too many projects for one. Importing adds projects next to the ones you have.
              </p>
            </div>
            <div class="flex flex-wrap gap-3">
              <DisabledReason :reason="backupReason">
                <template #default="{ describedBy }">
                  <Button
                    :disabled="!!backupReason"
                    :aria-describedby="describedBy"
                    @click="workspace.backupAll()"
                  >
                    <DatabaseBackup aria-hidden="true" />
                    Back up all projects
                  </Button>
                </template>
              </DisabledReason>
              <DisabledReason :reason="importReason">
                <template #default="{ describedBy }">
                  <Button
                    variant="outline"
                    :disabled="!!importReason"
                    :aria-describedby="describedBy"
                    @click="fileInput?.click()"
                  >
                    <FileUp aria-hidden="true" />
                    Import a backup or project…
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

          <section
            id="motion"
            aria-labelledby="motion-title"
            class="grid scroll-mt-6 gap-4 py-8 first:pt-0"
          >
            <fieldset class="grid gap-3">
              <legend
                id="motion-title"
                class="mb-1 text-2xl font-semibold tracking-tight text-text"
              >
                Motion
              </legend>
              <label
                v-for="option in MOTION_OPTIONS"
                :key="option.value"
                class="flex cursor-pointer items-start gap-3 rounded-md p-1"
              >
                <input
                  v-model="motion.setting.value"
                  type="radio"
                  name="motion"
                  :value="option.value"
                  class="mt-0.5 size-4 shrink-0 accent-mint"
                >
                <span class="grid gap-0.5">
                  <span class="text-sm text-text">{{ option.label }}</span>
                  <span class="text-xs text-text-muted">
                    {{ option.description }}
                    <template v-if="option.value === 'system'"> {{ systemMotionText }}</template>
                  </span>
                </span>
              </label>
            </fieldset>
          </section>

          <section
            id="shortcuts"
            aria-labelledby="shortcuts-title"
            class="grid scroll-mt-6 gap-4 py-8 first:pt-0"
          >
            <div class="grid gap-1">
              <h2
                id="shortcuts-title"
                class="text-2xl font-semibold tracking-tight text-text"
              >
                Keyboard shortcuts
              </h2>
              <p class="text-xs text-text-muted">
                Press <Kbd>?</Kbd> on the canvas to see them there.
              </p>
            </div>
            <Button
              variant="outline"
              class="w-fit"
              @click="openShortcutSheet('all')"
            >
              <Keyboard aria-hidden="true" /> Show all shortcuts
            </Button>
          </section>

          <section
            id="clear"
            aria-labelledby="clear-title"
            class="grid scroll-mt-6 gap-4 py-8 last:pb-0 md:grid-cols-[1fr_auto] md:items-end"
          >
            <div class="grid gap-1">
              <h2
                id="clear-title"
                class="text-2xl font-semibold tracking-tight text-text"
              >
                Clear all data
              </h2>
              <p class="text-xs text-text-muted">
                Removes every project and saved version from this browser and resets the settings. Back up
                first if you may need them again.
              </p>
            </div>
            <DisabledReason :reason="clearReason">
              <template #default="{ describedBy }">
                <Button
                  variant="outline"
                  class="text-failure"
                  :disabled="!!clearReason"
                  :aria-describedby="describedBy"
                  @click="clearOpen = true"
                >
                  <Trash2 aria-hidden="true" />
                  Clear all data…
                </Button>
              </template>
            </DisabledReason>
          </section>
        </div>
      </div>
    </main>

    <ConfirmDialog
      v-model:open="clearOpen"
      title="Clear all Cascade data?"
      :description="`Every project and saved version in this browser is removed, and settings are reset. This cannot be undone. Type “${CLEAR_PHRASE}” to confirm.`"
      confirm-label="Clear all data"
      :confirm-text="CLEAR_PHRASE"
      destructive
      @confirm="clearAll"
    />
  </div>
</template>
