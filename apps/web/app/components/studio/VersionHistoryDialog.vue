<script setup lang="ts">
import type { CascadeDocument } from '@cascade/model'
import { ArrowLeft, History, Pencil, RotateCcw, Trash2 } from '@lucide/vue'
import { useMediaQuery } from '@vueuse/core'
import { computed, nextTick, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { toast } from 'vue-sonner'
import ConfirmDialog from '~/components/common/ConfirmDialog.vue'
import DisabledReason from '~/components/common/DisabledReason.vue'
import StateMessage from '~/components/common/StateMessage.vue'
import StackedSelect from './StackedSelect.vue'
import VersionChanges from './VersionChanges.vue'
import ArchitecturePreview from '~/components/project/ArchitecturePreview.vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { loadProjectStorage, useVersions } from '~/composables/useProjectStorage'
import { useStudioContext } from '~/composables/useStudio'
import { storageErrorMessage } from '~/composables/useWorkspace'
import type { DesignComparison } from '~/engine/comparison'
import { useEngineClient } from '~/engine/engineClient'
import type { RevisionKind } from '~/persistence/db'
import type { VersionSummary } from '~/persistence/projectRepository'
import { formatBytes } from '~/persistence/quota'
import { designAreas, type DesignArea } from '~/studio/designArea'
import { designCounts } from '~/utils/designCounts'

/**
 * The project's stored versions: name the current design, see what an earlier one looked like and
 * what changed since, and bring it back. Restoring replaces the open document as one undoable edit.
 * The dialog is modal, so the current design cannot change while versions are compared with it.
 */
/** The design on screen, which the preview shows when the version has it. */
const props = defineProps<{ area?: DesignArea }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ restoreFocus: [], restored: [] }>()

const KIND: Record<RevisionKind, string> = {
  checkpoint: 'Saved by you',
  autosave: 'Automatic',
  backup: 'Before a restore or upgrade',
  plan: 'Plan generated',
}
const CURRENT = 'current'

type Content = { ok: true, document: CascadeDocument } | { ok: false, message: string }

const studio = useStudioContext()
const provenance = useVersions()
const engine = useEngineClient()
const repository = async () => (await loadProjectStorage(provenance)).repository
/** Both columns fit from here; below, the list and the selected version take turns. */
const wide = useMediaQuery('(min-width: 768px)')

const readOnlyReason = computed(() => studio.editable.value ? undefined : 'This project is open in another tab. Close it there first.')

const versions = shallowRef<VersionSummary[]>([])
const loading = ref(false)
const listError = ref<string | null>(null)
const selectedId = ref<number | null>(null)
const selected = computed(() => versions.value.find(v => v.id === selectedId.value))
/** The selected version's document, or why it cannot be read; null while it loads. */
const content = shallowRef<Content | null>(null)
const document = computed(() => content.value?.ok ? content.value.document : undefined)
/** What the selected version is compared with: the current design or another version's id. */
const compareWith = ref(CURRENT)
const comparison = shallowRef<DesignComparison | null>(null)
const comparisonError = ref<string | null>(null)
const busy = ref(false)
const announcement = ref('')
const newName = ref('')
/** The selected version's name is being edited. */
const naming = ref(false)

const time = (version: VersionSummary) => new Date(version.savedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
/** Automatic versions all have the same label, so their time names them. */
const title = (version: VersionSummary) => version.kind === 'autosave' ? time(version) : version.label
const counts = computed(() => document.value && designCounts(document.value))

async function refresh(): Promise<void> {
  versions.value = await (await repository()).versions(studio.projectId)
}

watch(open, async (isOpen) => {
  if (!isOpen) return
  versions.value = []
  selectedId.value = null
  listError.value = null
  announcement.value = ''
  newName.value = ''
  loading.value = true
  try {
    // The version a pending save replaces is part of the history too.
    await studio.flush()
    await refresh()
    if (wide.value) selectedId.value = versions.value[0]?.id ?? null
  }
  catch (error) {
    listError.value = storageErrorMessage('read the versions', error)
  }
  finally {
    loading.value = false
  }
}, { immediate: true })

// Only the latest request may show its result, so quick selection cannot leave an older one.
let contentRequest = 0
watch(selectedId, async (id) => {
  const request = ++contentRequest
  content.value = null
  compareWith.value = CURRENT
  naming.value = false
  if (id === null) return
  const result = await read(id)
  if (request === contentRequest) content.value = result
})

async function read(id: number): Promise<Content> {
  try {
    const result = await (await repository()).readVersion(id)
    return result.ok ? result : { ok: false, message: result.error.message }
  }
  catch (error) {
    return { ok: false, message: storageErrorMessage('read this version', error) }
  }
}

const others = computed(() => [
  { value: CURRENT, label: 'Current design' },
  ...versions.value.filter(v => v.id !== selectedId.value).map(v => ({ value: String(v.id), label: v.kind === 'autosave' ? `${time(v)} (automatic)` : `${v.label} (${time(v)})` })),
])
const other = computed(() => versions.value.find(v => String(v.id) === compareWith.value))
/** Versions are listed most recent first; the current design is more recent than all of them. */
const selectedIsOlder = computed(() => !other.value || versions.value.indexOf(selected.value!) > versions.value.indexOf(other.value))
const direction = computed(() => {
  if (!selected.value) return ''
  const names = [title(selected.value), other.value ? title(other.value) : 'the current design']
  const [older, newer] = selectedIsOlder.value ? names : names.reverse()
  return `From ${older} to ${newer}`
})

let comparisonRequest = 0
async function compare(): Promise<void> {
  const request = ++comparisonRequest
  comparison.value = null
  comparisonError.value = null
  const own = document.value
  const current = studio.document.value
  if (!own || !current) return
  try {
    let against: CascadeDocument = current
    if (other.value) {
      const result = await read(other.value.id)
      if (!result.ok) throw new Error(`The other version could not be read: ${result.message}`)
      against = result.document
    }
    const result = await (selectedIsOlder.value ? engine.compare(own, against) : engine.compare(against, own))
    if (request === comparisonRequest) comparison.value = result
  }
  catch (error) {
    if (request === comparisonRequest) comparisonError.value = error instanceof Error ? error.message : String(error)
  }
}
watch([document, compareWith], () => void compare())

/** Runs a change of the stored versions; the reason of a failure is shown and nothing else happens. */
async function change(action: string, run: () => Promise<void>): Promise<void> {
  if (busy.value || readOnlyReason.value) return
  busy.value = true
  try {
    await run()
  }
  catch (error) {
    toast.error(storageErrorMessage(action, error))
  }
  finally {
    busy.value = false
  }
}

const nameId = useId()
const nameField = useTemplateRef<{ $el: HTMLInputElement }>('nameField')
function saveVersion(): Promise<void> {
  return change('save the version', async () => {
    if (!(await studio.flush())) {
      toast.error('Your latest changes could not be saved, so no version was made.')
      return
    }
    const saved = await (await repository()).checkpoint(studio.projectId, newName.value)
    newName.value = ''
    await refresh()
    if (wide.value) selectedId.value = saved.id!
    announcement.value = `Saved version ${saved.label}.`
  })
}

const renameId = useId()
const rename = ref('')
const renameField = useTemplateRef<{ $el: HTMLInputElement }>('renameField')
const renameButton = useTemplateRef<{ $el: HTMLElement }>('renameButton')
async function startNaming(): Promise<void> {
  if (!selected.value) return
  rename.value = selected.value.kind === 'checkpoint' ? selected.value.label : ''
  naming.value = true
  await nextTick()
  renameField.value?.$el.focus()
  renameField.value?.$el.select()
}
async function stopNaming(): Promise<void> {
  naming.value = false
  await nextTick()
  renameButton.value?.$el.focus()
}
function nameVersion(): Promise<void> {
  return change('name the version', async () => {
    const name = rename.value.trim()
    if (!selected.value || !name) return
    await (await repository()).nameVersion(selected.value.id, name)
    await refresh()
    announcement.value = `Named the version ${name}.`
    await stopNaming()
  })
}

const deleteOpen = ref(false)
function deleteVersion(): Promise<void> {
  return change('delete the version', async () => {
    const version = selected.value
    if (!version) return
    const index = versions.value.indexOf(version)
    await (await repository()).deleteVersion(version.id)
    await refresh()
    selectedId.value = wide.value ? (versions.value[Math.min(index, versions.value.length - 1)]?.id ?? null) : null
    announcement.value = `Deleted ${title(version)}.`
    // The Delete button goes away with the last version, and with the details on a narrow screen.
    if (selectedId.value === null) {
      await nextTick()
      nameField.value?.$el.focus()
    }
  })
}

function restore(): Promise<void> {
  return change('restore the version', async () => {
    const version = selected.value
    if (!version || !document.value) return
    const outcome = await studio.restoreVersion(document.value, title(version))
    if (!outcome.ok) {
      toast.error(outcome.reason)
      return
    }
    if (!outcome.changed) {
      toast.info('The current design is already the same as this version.')
      return
    }
    open.value = false
    emit('restored')
    const restored = studio.document.value
    toast.success(`Restored “${title(version)}”.`, {
      description: 'The design from before is kept in Version history.',
      action: {
        label: 'Undo',
        // After another edit, Undo would take back that edit and not the restore.
        onClick: () => {
          if (studio.document.value === restored) studio.travel('undo')
          else toast.info('You have made other changes since. Use Undo to step back through them.')
        },
      },
    })
  })
}

const restoreReason = computed(() => readOnlyReason.value
  ?? (content.value === null ? 'The version is still loading.' : content.value.ok ? undefined : 'This version cannot be read.'))

async function back(): Promise<void> {
  const id = selectedId.value
  selectedId.value = null
  await nextTick()
  globalThis.document.getElementById(`version-${id}`)?.focus()
}
const heading = useTemplateRef<HTMLElement>('heading')
async function select(id: number): Promise<void> {
  selectedId.value = id
  if (wide.value) return
  await nextTick()
  heading.value?.focus()
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      class="flex h-dvh max-h-dvh max-w-full flex-col gap-0 rounded-none border-line bg-panel p-0 sm:h-[90dvh] sm:max-w-5xl sm:rounded-xl"
      data-testid="version-history"
      @close-auto-focus.prevent="emit('restoreFocus')"
    >
      <DialogHeader class="flex flex-row items-center gap-3 border-b border-line py-4 pr-12 pl-6 text-left">
        <History
          class="size-6 shrink-0 text-mint"
          aria-hidden="true"
        />
        <DialogTitle class="min-w-0 text-xl">
          Version history
        </DialogTitle>
        <DialogDescription class="sr-only">
          Earlier versions of this project, kept in this browser. Compare one with the current design or restore it.
        </DialogDescription>
      </DialogHeader>

      <div class="flex min-h-0 flex-1">
        <!-- The list -->
        <div
          class="flex w-full flex-col md:w-80 md:shrink-0 md:border-r md:border-line"
          :class="{ 'max-md:hidden': selectedId !== null }"
        >
          <form
            class="grid gap-1.5 border-b border-line px-6 py-4 md:px-4"
            @submit.prevent="saveVersion"
          >
            <label
              :for="nameId"
              class="text-xs text-text"
            >Save the current design as a version</label>
            <div class="flex gap-2">
              <Input
                :id="nameId"
                ref="nameField"
                v-model="newName"
                maxlength="80"
                autocomplete="off"
                placeholder="Name (optional)"
                :disabled="!!readOnlyReason"
              />
              <DisabledReason
                v-slot="{ describedBy }"
                :reason="readOnlyReason"
              >
                <Button
                  type="submit"
                  :disabled="!!readOnlyReason"
                  :aria-describedby="describedBy"
                >
                  Save
                </Button>
              </DisabledReason>
            </div>
            <p
              v-if="readOnlyReason"
              class="text-xs text-text-muted"
            >
              {{ readOnlyReason }} You can still look at versions and compare them.
            </p>
          </form>

          <StateMessage
            v-if="loading"
            kind="loading"
            title="Loading versions…"
          />
          <StateMessage
            v-else-if="listError"
            kind="error"
            title="The versions could not be read"
            :description="listError"
          />
          <template v-else>
            <ul
              class="min-h-0 flex-1 overflow-y-auto p-2"
              aria-label="Versions"
            >
              <li class="grid gap-0.5 px-4 py-2 md:px-2">
                <span class="text-sm font-medium text-text">Current design</span>
                <span class="text-xs text-text-muted">What you are working on now</span>
              </li>
              <li
                v-for="version in versions"
                :key="version.id"
              >
                <button
                  :id="`version-${version.id}`"
                  type="button"
                  class="grid w-full gap-0.5 rounded-md px-4 py-2 text-left hover:bg-elevated focus-visible:ring-2 focus-visible:ring-mint/40 focus-visible:outline-none md:px-2"
                  :class="{ 'bg-mint-soft hover:bg-mint-soft': version.id === selectedId }"
                  :aria-current="version.id === selectedId ? 'true' : undefined"
                  @click="select(version.id)"
                >
                  <span class="truncate text-sm font-medium text-text">{{ title(version) }}</span>
                  <span class="text-xs text-text-muted">{{ KIND[version.kind] }}<template v-if="version.kind !== 'autosave'"> · {{ time(version) }}</template></span>
                </button>
              </li>
            </ul>
            <p class="border-t border-line px-6 py-3 text-xs text-text-muted md:px-4">
              Versions stay in this browser and are not part of exports or backups. Cascade keeps the
              newest 20 automatic ones, the newest 10 from before a restore or upgrade and the designs of
              the newest 10 plans you generated. Those you save or name stay until you delete them.
            </p>
          </template>
        </div>

        <!-- The selected version -->
        <div
          class="min-w-0 flex-1 overflow-y-auto px-6 py-5"
          :class="{ 'max-md:hidden': selectedId === null }"
        >
          <template v-if="selected">
            <Button
              variant="ghost"
              size="sm"
              class="mb-3 -ml-2 md:hidden"
              @click="back"
            >
              <ArrowLeft aria-hidden="true" /> All versions
            </Button>
            <form
              v-if="naming"
              class="grid gap-1.5"
              data-own-escape
              @submit.prevent="nameVersion"
              @keydown.escape.prevent.stop="stopNaming"
            >
              <label
                :for="renameId"
                class="text-xs text-text"
              >Version name</label>
              <div class="flex flex-wrap gap-2">
                <Input
                  :id="renameId"
                  ref="renameField"
                  v-model="rename"
                  class="max-w-72"
                  maxlength="80"
                  autocomplete="off"
                />
                <DisabledReason
                  v-slot="{ describedBy }"
                  :reason="rename.trim() ? undefined : 'Enter a name first.'"
                >
                  <Button
                    type="submit"
                    :disabled="!rename.trim()"
                    :aria-describedby="describedBy"
                  >
                    Save name
                  </Button>
                </DisabledReason>
                <Button
                  variant="outline"
                  type="button"
                  @click="stopNaming"
                >
                  Cancel
                </Button>
              </div>
            </form>
            <h3
              v-else
              ref="heading"
              tabindex="-1"
              class="text-lg font-semibold text-text outline-none wrap-anywhere"
            >
              {{ title(selected) }}
            </h3>
            <p class="mt-1 text-xs text-text-muted">
              {{ KIND[selected.kind] }}<template v-if="selected.kind !== 'autosave'">
                · {{ time(selected) }}
              </template> · {{ formatBytes(selected.sizeBytes) }}<template v-if="counts">
                · {{ counts }}
              </template>
            </p>

            <div class="mt-4 flex flex-wrap gap-2">
              <DisabledReason
                v-slot="{ describedBy }"
                :reason="restoreReason"
              >
                <Button
                  :disabled="!!restoreReason"
                  :aria-describedby="describedBy"
                  @click="restore"
                >
                  <RotateCcw aria-hidden="true" /> Restore
                </Button>
              </DisabledReason>
              <DisabledReason
                v-if="!naming && content?.ok !== false"
                v-slot="{ describedBy }"
                :reason="readOnlyReason"
              >
                <Button
                  ref="renameButton"
                  variant="outline"
                  :disabled="!!readOnlyReason"
                  :aria-describedby="describedBy"
                  @click="startNaming"
                >
                  <Pencil aria-hidden="true" /> {{ selected.kind === 'checkpoint' ? 'Rename' : 'Name and keep' }}
                </Button>
              </DisabledReason>
              <DisabledReason
                v-slot="{ describedBy }"
                :reason="readOnlyReason"
              >
                <Button
                  variant="outline"
                  :disabled="!!readOnlyReason"
                  :aria-describedby="describedBy"
                  @click="deleteOpen = true"
                >
                  <Trash2 aria-hidden="true" /> Delete
                </Button>
              </DisabledReason>
            </div>

            <StateMessage
              v-if="content === null"
              kind="loading"
              title="Loading the version…"
            />
            <StateMessage
              v-else-if="!content.ok"
              kind="error"
              title="This version cannot be read"
              :description="content.message"
            />
            <template v-else>
              <div class="mt-5 h-56 rounded-lg border border-line bg-canvas p-3">
                <ArchitecturePreview
                  :key="selected.id"
                  :document="content.document"
                  :area="props.area && designAreas(content.document).includes(props.area) ? props.area : undefined"
                />
              </div>

              <h4 class="mt-6 text-sm font-semibold text-text">
                What changed
              </h4>
              <div class="mt-2 max-w-xs">
                <StackedSelect
                  v-model="compareWith"
                  label="Compare with"
                  :options="others"
                />
              </div>
              <p class="mt-3 mb-3 text-xs text-text-muted wrap-anywhere">
                {{ direction }}
              </p>
              <div
                v-if="comparisonError"
                role="alert"
                class="grid justify-items-start gap-2 text-sm text-text"
              >
                <p>The changes could not be listed: {{ comparisonError }}</p>
                <Button
                  variant="outline"
                  size="sm"
                  @click="compare"
                >
                  Try again
                </Button>
              </div>
              <p
                v-else-if="!comparison"
                role="status"
                class="text-sm text-text-muted"
              >
                Comparing…
              </p>
              <VersionChanges
                v-else
                :comparison="comparison"
              />
            </template>
          </template>
          <StateMessage
            v-else-if="!loading && !listError"
            kind="empty"
            :icon="History"
            title="No versions yet"
            description="Cascade keeps versions automatically while you edit. You can also save one yourself."
          />
        </div>
      </div>
      <p
        class="sr-only"
        role="status"
      >
        {{ announcement }}
      </p>

      <ConfirmDialog
        v-model:open="deleteOpen"
        :title="`Delete “${selected ? title(selected) : ''}”?`"
        description="This version is removed from this browser. The current design does not change."
        confirm-label="Delete version"
        destructive
        @confirm="deleteVersion"
      />
    </DialogContent>
  </Dialog>
</template>
