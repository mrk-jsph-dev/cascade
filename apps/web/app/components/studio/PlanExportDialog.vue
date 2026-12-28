<script setup lang="ts">
import { serializeDocument, type CascadeDocument } from '@cascade/model'
import { Download, FileCode, FileJson, FileText, Info, LoaderCircle, Package } from '@lucide/vue'
import { computed, nextTick, ref, shallowRef, useId, watch } from 'vue'
import DisabledReason from '~/components/common/DisabledReason.vue'
import StatusBadge, { type StatusKind } from '~/components/common/StatusBadge.vue'
import PlanSince from './PlanSince.vue'
import VersionChanges from './VersionChanges.vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { loadProjectStorage, useVersions } from '~/composables/useProjectStorage'
import { storageErrorMessage } from '~/composables/useWorkspace'
import { useEngineClient } from '~/engine/engineClient'
import { artifactAvailable, NO_REFERENCES, type PlanPreview, type PlanReadinessLevel, type PlanReferences, type PlanSelection, type ReferenceArtifact } from '~/engine/plan'
import { GENERATE_LABEL } from '~/studio/areaReview'
import { AREA_LABEL, designAreas, type DesignArea } from '~/studio/designArea'
import { downloadBytes, downloadText } from '~/utils/download'

/**
 * Technical and non-functional plan package export. The engine builds the preview (archive name,
 * readiness, the files this design produces) and the archive itself, so what the dialog lists is
 * exactly what the ZIP contains, byte-identical to `cascade plan` for the same document. Optional
 * reference artifacts are shown with their own readiness. One the engine can emit for this design
 * is an opt-in checkbox, off by default; the others stay disabled with the engine's reason.
 *
 * A project can hold several designs. The one on screen is planned on its own; the whole project is
 * a choice.
 *
 * A change plan is the same package plus what changed since an earlier design. The design of every
 * generated package is remembered in this browser, so a later change plan can start from it.
 */
const props = defineProps<{
  doc: CascadeDocument
  /** The design on screen, which is the one planned unless the whole project is asked for. */
  area: DesignArea
  /**
   * Finishes pending saves. The package carries the document's save time, so it is built from the
   * document as saved: the project exported afterwards is then the same document.
   */
  settle?: () => Promise<unknown>
  /** The project is open for editing in another tab, so nothing may be stored for it here. */
  lockedElsewhere?: boolean
  /** Why the cloud design cannot be opened, if so. */
  cloudReason?: string
  /** Why the pipeline cannot be opened, if so. */
  pipelineReason?: string
}>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ restoreFocus: [], openPage: [kind: 'cloud' | 'pipeline'] }>()
const engine = useEngineClient()
const provenance = useVersions()

const preview = ref<PlanPreview | null>(null)
/** Pending saves are being finished before the first preview. */
const settling = ref(false)
const building = ref(false)
/** Why the archive could not be built. */
const error = ref<string | null>(null)
/** Why the file list could not be prepared, or updated after a reference was toggled. */
const previewError = ref<string | null>(null)
const sha256 = ref<string | null>(null)
const references = ref<PlanReferences>({ ...NO_REFERENCES })
const scope = ref<'all' | 'changes'>('all')
const scopeName = useId()
const coverageName = useId()
/** The design planned on its own; null for the whole project. */
const design = ref<DesignArea | null>(null)
const areas = computed(() => designAreas(props.doc))
const several = computed(() => areas.value.length > 1)
/** What the dialog is about, for a project with one design too. */
const planned = computed(() => design.value ?? (several.value ? null : areas.value[0]!))
const leftOut = computed(() => areas.value.filter(area => area !== design.value).map(area => AREA_LABEL[area].toLowerCase()).join(' and '))
const title = computed(() => planned.value ? GENERATE_LABEL[planned.value] : 'Generate project plan')
/** The design a change plan starts from; null until one is chosen. */
const earlier = shallowRef<CascadeDocument | null>(null)
/** Whether the exported design was remembered, or why not; null before an export. */
const remembered = ref<string | null>(null)
// Only the latest preview request may update the dialog, so quick toggling cannot show a stale list.
let previewRequest = 0

const waitsForChoice = computed(() => scope.value === 'changes' && !earlier.value)
const loading = computed(() => settling.value || (!preview.value && !previewError.value && !waitsForChoice.value))
const selection = (): PlanSelection => ({
  references: { ...references.value },
  ...(design.value ? { design: design.value } : {}),
  ...(scope.value === 'changes' && earlier.value ? { earlier: earlier.value } : {}),
})

async function refreshPreview(): Promise<void> {
  const request = ++previewRequest
  try {
    const next = await engine.planPreview(props.doc, selection())
    if (request !== previewRequest) return
    preview.value = next
    previewError.value = null
  }
  catch (cause) {
    if (request === previewRequest) previewError.value = cause instanceof Error ? cause.message : String(cause)
  }
}

// Each opening previews the document as it is now, without references; the modal dialog blocks edits meanwhile.
watch(open, async (value) => {
  if (!value) return
  preview.value = null
  error.value = null
  previewError.value = null
  sha256.value = null
  references.value = { ...NO_REFERENCES }
  remembered.value = null
  scope.value = 'all'
  earlier.value = null
  design.value = several.value ? props.area : null
  settling.value = true
  try {
    await props.settle?.()
    // A save updates `doc` in the parent; the new value arrives with its next render.
    await nextTick()
  }
  finally {
    settling.value = false
  }
  if (!waitsForChoice.value) await refreshPreview()
}, { immediate: true })

// Another design, scope or starting point is another package, so the earlier one is cleared at once.
watch([design, scope, earlier], async () => {
  if (!open.value || settling.value) return
  previewRequest++
  preview.value = null
  previewError.value = null
  error.value = null
  sha256.value = null
  remembered.value = null
  if (!waitsForChoice.value) await refreshPreview()
})
function chooseDesign(value: DesignArea | null): void {
  // Each design offers its own reference files.
  references.value = { ...NO_REFERENCES }
  design.value = value
}
function chooseScope(value: 'all' | 'changes'): void {
  earlier.value = null
  scope.value = value
}

/** How the version history names this plan. */
function versionLabel(): string {
  const changes = scope.value === 'changes'
  // A project that is only an architecture has one plan, so naming the design would add nothing.
  if (!design.value && (!planned.value || planned.value === 'architecture')) return changes ? 'Change plan' : 'Full plan'
  return `${AREA_LABEL[planned.value!]} ${changes ? 'change plan' : 'plan'}`
}

/** Keeps the exported design for a later change plan. A failure never takes back the download. */
async function remember(doc: CascadeDocument, label: string): Promise<string> {
  if (props.lockedElsewhere) return 'This design was not remembered for a later change plan, because the project is open in another tab.'
  try {
    await (await loadProjectStorage(provenance)).repository.recordPlan(doc, label)
    return 'This design is remembered in this browser. Later, you can generate a plan of only what changed since.'
  }
  catch (cause) {
    return `The ZIP was made, but its design was not remembered for a later change plan. ${storageErrorMessage('store it', cause)}`
  }
}

function setReference(artifact: ReferenceArtifact, value: boolean): void {
  references.value = { ...references.value, [artifact.id]: value }
  sha256.value = null
  remembered.value = null
  void refreshPreview()
}

const DESIGN_NOUN: Record<DesignArea, string> = { architecture: 'architecture', cloud: 'cloud design', pipeline: 'pipeline' }
const BADGE: Record<PlanReadinessLevel, { status: StatusKind, label: string }> = {
  'planning-ready': { status: 'healthy', label: 'Ready for planning' },
  'configured': { status: 'healthy', label: 'Ready for planning' },
  'conceptual-draft': { status: 'degraded', label: 'Draft' },
  'contradiction': { status: 'failed', label: 'Blocked' },
}

const readiness = computed(() => preview.value?.readiness)
const changes = computed(() => preview.value?.changes)
/** The design is fine, but nothing changed that a plan covers. */
const nothingToPlan = computed(() => !!changes.value && !readiness.value?.exportable && readiness.value?.design.level !== 'contradiction')
const NO_LAYOUT = { moved: 0, restyled: 0, reordered: 0 }
const hasOther = computed(() => !!changes.value && (changes.value.notDecided.length > 0 || Object.values(changes.value.layout).some(count => count > 0)))
const badge = computed(() => readiness.value ? BADGE[readiness.value.design.level] : undefined)
const summary = computed(() => {
  const design = readiness.value?.design
  if (!design) return ''
  const parts: string[] = []
  if (design.open.length > 0) parts.push(`${design.open.length} open ${design.open.length === 1 ? 'decision' : 'decisions'} included`)
  if (design.delegated > 0) parts.push(`${design.delegated} delegated to the coding agent`)
  if (design.level === 'conceptual-draft') parts.push('exported as a draft')
  return parts.length > 0 ? parts.join(' · ') : 'No open decisions'
})

function iconFor(path: string) {
  if (path.endsWith('.json')) return FileJson
  if (path.endsWith('.svg')) return FileCode
  return FileText
}

// The button stays enabled while building (repeat clicks are ignored) so focus never leaves the
// dialog: a control that disables itself under focus drops focus to the document body.
async function generate(): Promise<void> {
  if (!preview.value || building.value) return
  building.value = true
  error.value = null
  const doc = props.doc
  const { fileName } = preview.value
  const request = previewRequest
  const label = versionLabel()
  try {
    const archive = await engine.planArchive(doc, selection())
    downloadBytes(fileName, archive.bytes, 'application/zip')
    // The dialog may show another package by now; the results belong to the one that was built.
    if (request === previewRequest) sha256.value = archive.sha256
    const outcome = await remember(doc, label)
    if (request === previewRequest) remembered.value = outcome
  }
  catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause)
  }
  finally {
    building.value = false
  }
}

const projectFile = computed(() => areas.value.includes('architecture') ? 'architecture.json' : 'design.json')
// The same document the package would carry as architecture.json: each page's saved viewport is a
// view preference, so it is reset, and annotations are visual only, so they are left out, as in the
// package.
function exportArchitecture(): void {
  const doc = { ...props.doc, pages: props.doc.pages.map(page => ({ ...page, layout: { ...page.layout, viewport: { x: 0, y: 0, zoom: 1 } }, annotations: [] })) }
  downloadText(projectFile.value, serializeDocument(doc))
}

/**
 * The other designs where what an unavailable reference file misses is chosen. A workflow for a platform that
 * Cascade writes no file for misses nothing that a cloud could add.
 */
const elsewhere = computed(() => {
  const missing = (readiness.value?.artifacts ?? []).filter(artifact => !artifactAvailable(artifact)).map(artifact => artifact.id)
  const needed: Array<'cloud' | 'pipeline'> = []
  if (missing.some(id => id !== 'pipeline') || (missing.length > 0 && !props.doc.design.delivery.target && !props.doc.design.delivery.pipeline.customPlatform)) needed.push('cloud')
  if (missing.includes('pipeline')) needed.push('pipeline')
  return needed.filter(area => area !== props.area)
})

const generateReason = computed(() => {
  if (waitsForChoice.value) return 'Choose the earlier design first.'
  if (!preview.value) return previewError.value ? `The package could not be prepared: ${previewError.value}` : 'The package is still being prepared.'
  // The listed files would no longer match the archive the toggles ask for.
  if (previewError.value) return `The file list could not be updated: ${previewError.value}`
  return readiness.value?.exportable ? undefined : readiness.value?.blockedReason
})
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      class="flex h-dvh max-h-dvh max-w-full flex-col gap-0 rounded-none border-line bg-panel p-0 sm:h-auto sm:max-h-[90dvh] sm:max-w-3xl sm:rounded-xl"
      @close-auto-focus.prevent="emit('restoreFocus')"
    >
      <DialogHeader class="flex flex-row items-center gap-3 border-b border-line py-4 pr-12 pl-6 text-left">
        <Package
          class="size-6 shrink-0 text-mint"
          aria-hidden="true"
        />
        <DialogTitle class="text-xl">
          {{ title }}
        </DialogTitle>
        <DialogDescription class="sr-only">
          A ZIP with a plan that a coding agent can work from.
        </DialogDescription>
      </DialogHeader>

      <div class="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        <fieldset
          v-if="several"
          class="mb-5"
          data-testid="plan-coverage"
        >
          <legend class="text-sm font-semibold text-text">
            What to include
          </legend>
          <div class="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-sm text-text">
            <label class="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                class="size-4 accent-mint"
                :name="coverageName"
                :checked="design !== null"
                @change="chooseDesign(props.area)"
              > This {{ DESIGN_NOUN[props.area] }}
            </label>
            <label class="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                class="size-4 accent-mint"
                :name="coverageName"
                :checked="design === null"
                @change="chooseDesign(null)"
              > Whole project
            </label>
          </div>
          <p
            v-if="design"
            class="mt-2 text-xs text-text-muted"
          >
            Leaves out the {{ leftOut }}.
          </p>
        </fieldset>
        <fieldset class="mb-5">
          <legend class="text-sm font-semibold text-text">
            Plan for
          </legend>
          <div class="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-sm text-text">
            <label class="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                class="size-4 accent-mint"
                :name="scopeName"
                :checked="scope === 'all'"
                @change="chooseScope('all')"
              > Everything
            </label>
            <label class="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                class="size-4 accent-mint"
                :name="scopeName"
                :checked="scope === 'changes'"
                @change="chooseScope('changes')"
              > Only what changed
            </label>
          </div>
        </fieldset>
        <PlanSince
          v-if="scope === 'changes'"
          v-model:earlier="earlier"
          class="mb-5"
          :project-id="props.doc.id"
        />
        <p
          v-if="loading"
          role="status"
          class="flex items-center gap-2 text-sm text-text-muted"
        >
          <LoaderCircle
            class="size-4 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          /> Preparing the package…
        </p>
        <p
          v-else-if="previewError && !preview"
          role="alert"
          class="text-sm text-failure"
        >
          The package could not be prepared: {{ previewError }}
        </p>

        <template v-if="preview && readiness && badge">
          <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
            <StatusBadge
              :status="badge.status"
              :label="badge.label"
              data-testid="plan-readiness"
            />
            <span
              class="text-sm text-text-muted"
              data-testid="plan-summary"
            >{{ summary }}</span>
          </div>

          <section
            v-if="changes"
            class="mt-5"
            aria-labelledby="plan-changes-title"
            data-testid="plan-changes"
          >
            <h3
              id="plan-changes-title"
              class="text-sm font-semibold text-text"
            >
              What changed
            </h3>
            <p
              v-if="nothingToPlan"
              role="status"
              class="mt-2 text-sm text-text"
            >
              {{ readiness.blockedReason }}
            </p>
            <template v-else>
              <VersionChanges
                class="mt-3"
                :comparison="{ identical: false, areas: changes.toPlan, layout: NO_LAYOUT }"
              />
              <p
                v-if="changes.notesNotCompared > 0"
                class="mt-3 text-sm text-text"
              >
                {{ changes.notesNotCompared }} designer {{ changes.notesNotCompared === 1 ? 'note' : 'notes' }} in this plan may be new. The earlier design holds no notes to compare with.
              </p>
            </template>
            <template v-if="hasOther">
              <h4 class="mt-5 text-sm font-semibold text-text">
                Nothing to build
              </h4>
              <p class="mt-1 mb-3 text-xs text-text-muted">
                These differ too, but they are modeling settings or part of the drawing. The plan tells the agent not to plan work for them.
              </p>
              <VersionChanges :comparison="{ identical: false, areas: changes.notDecided, layout: changes.layout }" />
            </template>
          </section>

          <div
            v-if="!readiness.exportable && !nothingToPlan"
            role="alert"
            class="mt-4 rounded-lg border border-failure/40 bg-failure/5 p-4 text-sm text-text"
          >
            <p>{{ readiness.blockedReason }}</p>
            <p class="mt-2 text-text-muted">
              You can still export the project itself as {{ projectFile }}.
            </p>
            <Button
              class="mt-3"
              variant="outline"
              size="sm"
              @click="exportArchitecture"
            >
              <FileJson aria-hidden="true" /> Export {{ projectFile }}
            </Button>
          </div>

          <template v-else-if="readiness.exportable">
            <p
              class="mt-4 truncate rounded-lg border border-control-border bg-elevated/60 px-4 py-3 font-mono text-sm text-text"
              data-testid="plan-file-name"
              :title="preview.fileName"
            >
              {{ preview.fileName }}
            </p>

            <div class="mt-5 grid gap-6 md:grid-cols-2">
              <section
                class="min-w-0"
                aria-labelledby="plan-files-title"
              >
                <h3
                  id="plan-files-title"
                  class="text-sm font-semibold text-text"
                >
                  Files in the ZIP
                </h3>
                <ul
                  class="mt-3 grid gap-2.5"
                  aria-labelledby="plan-files-title"
                >
                  <li
                    v-for="path in preview.files"
                    :key="path"
                    class="flex min-w-0 items-start gap-2.5 text-sm text-text"
                  >
                    <component
                      :is="iconFor(path)"
                      class="mt-0.5 size-4 shrink-0 text-mint"
                      aria-hidden="true"
                    /><span class="min-w-0 [overflow-wrap:anywhere]">{{ path }}</span>
                  </li>
                </ul>
                <p class="mt-3 text-xs text-text-muted">
                  Only files with content for this design are included.
                </p>
              </section>

              <section
                class="min-w-0"
                :aria-labelledby="readiness.artifacts.length > 0 ? 'plan-artifacts-title' : 'plan-use-title'"
              >
                <h3
                  v-if="readiness.artifacts.length > 0"
                  id="plan-artifacts-title"
                  class="text-sm font-semibold text-text"
                >
                  Optional reference files
                </h3>
                <ul
                  v-if="readiness.artifacts.length > 0"
                  class="mt-3 grid divide-y divide-line"
                >
                  <li
                    v-for="artifact in readiness.artifacts"
                    :key="artifact.id"
                    class="py-3 first:pt-0"
                    :data-testid="`plan-artifact-${artifact.id}`"
                  >
                    <label
                      v-if="artifactAvailable(artifact)"
                      class="flex min-w-0 cursor-pointer items-start gap-3 text-sm text-text-muted"
                    >
                      <input
                        type="checkbox"
                        class="mt-0.5 size-4 shrink-0 rounded border-control-border accent-mint"
                        :checked="references[artifact.id]"
                        :aria-describedby="`plan-artifact-${artifact.id}-note`"
                        @change="setReference(artifact, ($event.target as HTMLInputElement).checked)"
                      >
                      <span class="grid min-w-0 gap-0.5">
                        <span class="font-medium text-text">{{ artifact.label }}</span>
                        <span
                          :id="`plan-artifact-${artifact.id}-note`"
                          class="text-xs [overflow-wrap:anywhere]"
                        >{{ artifact.reason }}</span>
                      </span>
                    </label>
                    <DisabledReason
                      v-else
                      v-slot="{ describedBy }"
                      :reason="artifact.reason ?? 'Not available.'"
                    >
                      <label class="flex min-w-0 items-start gap-3 text-sm text-text-muted">
                        <input
                          type="checkbox"
                          class="mt-0.5 size-4 shrink-0 rounded border-control-border"
                          disabled
                          :aria-describedby="describedBy"
                        >
                        <span class="grid min-w-0 gap-0.5">
                          <span class="font-medium text-text">{{ artifact.label }}</span>
                          <!-- The reason is announced through describedBy; this copy is visual only. -->
                          <span
                            class="text-xs [overflow-wrap:anywhere]"
                            aria-hidden="true"
                          >{{ artifact.reason }}</span>
                        </span>
                      </label>
                    </DisabledReason>
                  </li>
                </ul>
                <div
                  v-if="elsewhere.length > 0"
                  class="mt-1 flex flex-wrap gap-2"
                >
                  <DisabledReason
                    v-if="elsewhere.includes('cloud')"
                    v-slot="{ describedBy }"
                    :reason="props.cloudReason"
                  >
                    <Button
                      variant="outline"
                      size="sm"
                      :disabled="!!props.cloudReason"
                      :aria-describedby="describedBy"
                      @click="emit('openPage', 'cloud')"
                    >
                      Open Cloud design
                    </Button>
                  </DisabledReason>
                  <DisabledReason
                    v-if="elsewhere.includes('pipeline')"
                    v-slot="{ describedBy }"
                    :reason="props.pipelineReason"
                  >
                    <Button
                      variant="outline"
                      size="sm"
                      :disabled="!!props.pipelineReason"
                      :aria-describedby="describedBy"
                      @click="emit('openPage', 'pipeline')"
                    >
                      Open pipeline
                    </Button>
                  </DisabledReason>
                </div>
                <div class="mt-4 flex gap-3 rounded-lg bg-mint/10 p-4 text-sm text-text">
                  <Info
                    class="mt-0.5 size-4 shrink-0 text-mint"
                    aria-hidden="true"
                  />
                  <div>
                    <p
                      id="plan-use-title"
                      class="font-semibold"
                    >
                      Use with any coding agent
                    </p>
                    <p class="mt-1">
                      Extract the ZIP. Give PLAN-PROMPT.md and your separate business requirements to the agent while it plans.
                    </p>
                  </div>
                </div>
              </section>
            </div>

            <p
              v-if="sha256"
              class="mt-5 break-all font-mono text-xs text-text-muted"
              data-testid="plan-sha256"
            >
              SHA-256 {{ sha256 }}
            </p>
            <p
              v-if="previewError"
              role="alert"
              class="mt-3 text-sm text-failure"
              data-testid="plan-preview-error"
            >
              The file list could not be updated: {{ previewError }}
            </p>
            <p
              v-if="error"
              role="alert"
              class="mt-3 text-sm text-failure"
            >
              The archive could not be built: {{ error }}
            </p>
          </template>
        </template>
      </div>

      <DialogFooter class="flex flex-row flex-wrap items-center gap-3 border-t border-line px-6 py-4 sm:justify-between">
        <!-- After an export the footer says whether its design was remembered: the list above can be long. -->
        <p
          class="mr-auto min-w-0 text-sm text-text-muted sm:flex-1"
          role="status"
        >
          <span
            v-if="remembered"
            class="text-text wrap-anywhere"
            data-testid="plan-remembered"
          >{{ remembered }}</span>
          <template v-else>
            No account or API key required
          </template>
        </p>
        <Button
          variant="outline"
          @click="open = false"
        >
          Cancel
        </Button>
        <DisabledReason
          v-slot="{ describedBy }"
          :reason="generateReason"
        >
          <Button
            :disabled="!preview || !readiness?.exportable || !!previewError"
            :aria-describedby="describedBy"
            :aria-busy="building"
            @click="generate"
          >
            <LoaderCircle
              v-if="building"
              class="animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            <Download
              v-else
              aria-hidden="true"
            /> Generate ZIP
          </Button>
        </DisabledReason>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
