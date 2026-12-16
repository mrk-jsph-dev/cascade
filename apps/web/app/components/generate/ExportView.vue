<script setup lang="ts">
/**
 * Export: the archive's facts (files, size, versions), what it gives you, what you still build,
 * what has been verified and what needs review, and the downloads. The ZIP is built in the browser
 * by the same deterministic generator as the CLI, so its SHA-256 matches a CLI build of the same
 * document.
 */
import type { CascadeDocument } from '@cascade/model'
import { serializeDocument } from '@cascade/model'
import { BadgeCheck, Download, Eye, FileJson, Hammer, LoaderCircle, Package } from '@lucide/vue'
import { computed, ref } from 'vue'
import { Button } from '~/components/ui/button'
import type { CatalogBundle, GeneratedArchive, GenerationPreview } from '~/engine/generation'
import { summarizeExport } from '~/generation/exportSummary'
import { formatBytes, totalBytes } from '~/generation/files'
import { downloadBytes, downloadText } from '~/utils/download'

const props = defineProps<{
  doc: CascadeDocument
  /**
   * The document the preview was generated from. The summary reads it instead of `doc` so that,
   * while an edit is still being regenerated, it describes the same design as the manifest and the
   * archive the download builds.
   */
  generated: CascadeDocument
  catalog: CatalogBundle
  preview: GenerationPreview
  /** Why the archive cannot be downloaded; undefined when it can. */
  blockedReason?: string
  archive: () => Promise<GeneratedArchive>
}>()

const building = ref(false)
const error = ref<string | null>(null)
const sha256 = ref<string | null>(null)

const manifest = computed(() => props.preview.manifest)
const fileName = computed(() => `${manifest.value?.root ?? 'cascade-project'}.zip`)

const summary = computed(() => manifest.value
  ? summarizeExport(manifest.value, props.catalog, props.generated, props.preview.compatibility)
  : undefined)

const SECTIONS = [
  { key: 'get', title: 'What you get', icon: Package, tone: 'text-mint' },
  { key: 'build', title: 'What you still build', icon: Hammer, tone: 'text-storage' },
  { key: 'verified', title: 'Verified?', icon: BadgeCheck, tone: 'text-healthy' },
  { key: 'review', title: 'Needs review', icon: Eye, tone: 'text-messaging' },
] as const

async function downloadArchive(): Promise<void> {
  building.value = true
  error.value = null
  try {
    const result = await props.archive()
    sha256.value = result.sha256
    downloadBytes(fileName.value, result.bytes, 'application/zip')
  }
  catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause)
  }
  finally {
    building.value = false
  }
}

function downloadArchitecture(): void {
  downloadText(`${manifest.value?.root ?? 'architecture'}.cascade.json`, serializeDocument(props.doc))
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <section
      v-if="manifest"
      aria-labelledby="archive-title"
    >
      <h3
        id="archive-title"
        class="mb-2 text-sm font-semibold text-text"
      >
        Archive
      </h3>
      <dl class="grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:grid-cols-4">
        <div>
          <dt class="text-text-muted">
            Files
          </dt>
          <dd class="font-mono text-text">
            {{ manifest.files.length + 1 }}
          </dd>
        </div>
        <div>
          <dt class="text-text-muted">
            Uncompressed
          </dt>
          <dd class="font-mono text-text">
            {{ formatBytes(totalBytes(manifest)) }}
          </dd>
        </div>
        <div>
          <dt class="text-text-muted">
            Target framework
          </dt>
          <dd class="font-mono text-text">
            {{ manifest.targetFramework }}
          </dd>
        </div>
        <div>
          <dt class="text-text-muted">
            Generator · catalog
          </dt>
          <dd class="font-mono text-text">
            {{ manifest.generatorVersion }} · {{ manifest.catalogVersion }} ({{ manifest.advisorySnapshotDate }})
          </dd>
        </div>
      </dl>
      <p class="mt-2 text-xs text-text-muted">
        The archive includes cascade.manifest.json, which lists every file with its SHA-256, template and the components it implements.
      </p>
    </section>

    <div
      v-if="summary"
      class="grid gap-4 lg:grid-cols-2"
    >
      <section
        v-for="section in SECTIONS"
        :key="section.key"
        :aria-labelledby="`export-${section.key}-title`"
        class="rounded-lg border border-line bg-panel p-4"
      >
        <h3
          :id="`export-${section.key}-title`"
          class="mb-2 flex items-center gap-2 text-sm font-semibold text-text"
        >
          <component
            :is="section.icon"
            class="size-4"
            :class="section.tone"
            aria-hidden="true"
          />
          {{ section.title }}
        </h3>
        <ul class="list-disc space-y-1 pl-5 text-xs text-text">
          <li
            v-for="line in summary[section.key]"
            :key="line"
          >
            {{ line }}
          </li>
        </ul>
      </section>
    </div>
    <StateMessage
      v-else
      kind="empty"
      title="Nothing to describe yet"
      :description="`What the archive contains, what you still build, what is verified and what needs review appear here once it can be generated. ${blockedReason ?? ''}`.trim()"
    />

    <section
      aria-labelledby="download-title"
      class="flex flex-col gap-2"
    >
      <h3
        id="download-title"
        class="text-sm font-semibold text-text"
      >
        Download
      </h3>
      <div class="flex flex-wrap gap-2">
        <DisabledReason
          v-slot="{ describedBy }"
          :reason="blockedReason"
        >
          <Button
            :disabled="blockedReason !== undefined || building"
            :aria-describedby="describedBy"
            data-testid="download-zip"
            @click="downloadArchive"
          >
            <LoaderCircle
              v-if="building"
              class="size-4 animate-spin"
              aria-hidden="true"
            />
            <Download
              v-else
              class="size-4"
              aria-hidden="true"
            />
            Download {{ fileName }}
          </Button>
        </DisabledReason>
        <Button
          variant="outline"
          @click="downloadArchitecture"
        >
          <FileJson
            class="size-4"
            aria-hidden="true"
          />
          Download architecture JSON
        </Button>
      </div>
      <p
        v-if="sha256"
        class="font-mono text-2xs text-text-muted"
        data-testid="archive-sha256"
      >
        SHA-256 {{ sha256 }}
      </p>
      <p
        v-if="error"
        role="alert"
        class="text-xs text-failure"
      >
        {{ error }}
      </p>
      <p class="text-xs text-text-muted">
        Generated in this browser; nothing is uploaded.
      </p>
    </section>
  </div>
</template>
