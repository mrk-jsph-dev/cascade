<script setup lang="ts">
import { serializeDocument, type CascadeDocument } from '@cascade/model'
import { Download, FileCode, FileJson, FileText, Info, LoaderCircle, Package } from '@lucide/vue'
import { computed, nextTick, ref, watch } from 'vue'
import DisabledReason from '~/components/common/DisabledReason.vue'
import StatusBadge, { type StatusKind } from '~/components/common/StatusBadge.vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { useEngineClient } from '~/engine/engineClient'
import { artifactAvailable, type PlanPreview, type PlanReadinessLevel, type PlanReferences, type ReferenceArtifact } from '~/engine/plan'
import { downloadBytes, downloadText } from '~/utils/download'

/**
 * Technical and non-functional plan package export. The engine builds the preview (archive name,
 * readiness, the files this design produces) and the archive itself, so what the dialog lists is
 * exactly what the ZIP contains, byte-identical to `cascade plan` for the same document. Optional
 * reference artifacts are shown with their own readiness. One the engine can emit for this design
 * is an opt-in checkbox, off by default; the others stay disabled with the engine's reason.
 */
const props = defineProps<{
  doc: CascadeDocument
  /**
   * Finishes pending saves. The package carries the document's save time, so it is built from the
   * document as saved: the project exported afterwards is then the same document.
   */
  settle?: () => Promise<unknown>
}>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ restoreFocus: [] }>()
const engine = useEngineClient()

const preview = ref<PlanPreview | null>(null)
const loading = ref(false)
const building = ref(false)
/** Why the archive could not be built. */
const error = ref<string | null>(null)
/** Why the file list could not be prepared, or updated after a reference was toggled. */
const previewError = ref<string | null>(null)
const sha256 = ref<string | null>(null)
const references = ref<PlanReferences>({ infrastructure: false, pipeline: false })
// Only the latest preview request may update the dialog, so quick toggling cannot show a stale list.
let previewRequest = 0

async function refreshPreview(): Promise<void> {
  const request = ++previewRequest
  try {
    const next = await engine.planPreview(props.doc, { ...references.value })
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
  references.value = { infrastructure: false, pipeline: false }
  loading.value = true
  try {
    await props.settle?.()
    // A save updates `doc` in the parent; the new value arrives with its next render.
    await nextTick()
    await refreshPreview()
  }
  finally {
    loading.value = false
  }
}, { immediate: true })

function setReference(artifact: ReferenceArtifact, value: boolean): void {
  references.value = { ...references.value, [artifact.id]: value }
  sha256.value = null
  void refreshPreview()
}

const BADGE: Record<PlanReadinessLevel, { status: StatusKind, label: string }> = {
  'planning-ready': { status: 'healthy', label: 'Ready for planning' },
  'configured': { status: 'healthy', label: 'Ready for planning' },
  'conceptual-draft': { status: 'degraded', label: 'Draft' },
  'contradiction': { status: 'failed', label: 'Blocked' },
}

const readiness = computed(() => preview.value?.readiness)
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
  try {
    const archive = await engine.planArchive(props.doc, { ...references.value })
    sha256.value = archive.sha256
    downloadBytes(preview.value.fileName, archive.bytes, 'application/zip')
  }
  catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause)
  }
  finally {
    building.value = false
  }
}

// The same document the package would carry as architecture.json: each page's saved viewport is a
// view preference, so it is reset, and annotations are visual only, so they are left out, as in the
// package.
function exportArchitecture(): void {
  const doc = { ...props.doc, pages: props.doc.pages.map(page => ({ ...page, layout: { ...page.layout, viewport: { x: 0, y: 0, zoom: 1 } }, annotations: [] })) }
  downloadText('architecture.json', serializeDocument(doc))
}

const generateReason = computed(() => {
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
          Generate plan package
        </DialogTitle>
        <DialogDescription class="sr-only">
          A portable technical and non-functional plan for a coding agent's planning workflow.
        </DialogDescription>
      </DialogHeader>

      <div class="min-h-0 flex-1 overflow-y-auto px-6 py-5">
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

          <div
            v-if="!readiness.exportable"
            role="alert"
            class="mt-4 rounded-lg border border-failure/40 bg-failure/5 p-4 text-sm text-text"
          >
            <p>{{ readiness.blockedReason }}</p>
            <p class="mt-2 text-text-muted">
              You can still export the design itself as architecture.json.
            </p>
            <Button
              class="mt-3"
              variant="outline"
              size="sm"
              @click="exportArchitecture"
            >
              <FileJson aria-hidden="true" /> Export architecture.json
            </Button>
          </div>

          <template v-else>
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
                  Technical plan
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
                aria-labelledby="plan-artifacts-title"
              >
                <h3
                  id="plan-artifacts-title"
                  class="text-sm font-semibold text-text"
                >
                  Optional reference artifacts
                </h3>
                <ul class="mt-3 grid divide-y divide-line">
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
                <div class="mt-4 flex gap-3 rounded-lg bg-mint/10 p-4 text-sm text-text">
                  <Info
                    class="mt-0.5 size-4 shrink-0 text-mint"
                    aria-hidden="true"
                  />
                  <div>
                    <p class="font-semibold">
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
        <p class="mr-auto text-sm text-text-muted">
          No account or API key required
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
