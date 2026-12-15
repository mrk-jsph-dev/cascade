<script setup lang="ts">
/**
 * Export: what the archive contains (files, size, versions, profiles), its limitations, and the
 * downloads. The ZIP is built in the browser by the same deterministic generator as the CLI, so
 * its SHA-256 matches a CLI build of the same document.
 */
import type { CascadeDocument } from '@cascade/model'
import { serializeDocument } from '@cascade/model'
import { Download, FileJson, LoaderCircle, TriangleAlert } from '@lucide/vue'
import { computed, ref } from 'vue'
import { Button } from '~/components/ui/button'
import type { CatalogBundle, GeneratedArchive, GenerationPreview } from '~/engine/generation'
import { formatBytes, totalBytes } from '~/generation/files'
import { downloadBytes, downloadText } from '~/utils/download'

const props = defineProps<{
  doc: CascadeDocument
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

function profileLabel(id: string): string {
  return props.catalog.dependencies.profiles.find(p => p.id === id)?.label ?? id
}

const verifiedBy = computed(() => [...new Set(manifest.value?.profiles.flatMap(p => p.verifiedBy) ?? [])])

/** "Recommended: verified in CI on 2026-12-15", or that it has not been verified yet. */
const verification = computed(() => verifiedBy.value.map((id) => {
  const date = props.catalog.dependencies.profiles.find(p => p.id === id)?.verifiedOn
  return `${profileLabel(id)}: ${date ? `verified in CI on ${date}` : 'not yet verified in CI'}`
}))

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

const LIMITATIONS = [
  'Operation handlers follow the architecture\'s steps but contain sample logic (marked SAMPLE:) that stores placeholder records.',
  'Cascade does not compile or run the code in the browser; the profiles listed here are verified by building, testing and smoke-testing generated projects in CI.',
  'The Compose stack is for local development: one replica per component, development credentials from .env, and a SQL Server Developer edition container where SQL Server is used.',
  'Cloud deployment targets are not generated in this release.',
]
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
        {{ verification.join('; ') || 'No tested profile covers these choices' }}, with catalog {{ manifest.catalogVersion }} versions. The archive includes cascade.manifest.json, which lists every file with its SHA-256, template and the components it implements.
      </p>
    </section>

    <section aria-labelledby="limits-title">
      <h3
        id="limits-title"
        class="mb-2 flex items-center gap-2 text-sm font-semibold text-text"
      >
        <TriangleAlert
          class="size-4 text-messaging"
          aria-hidden="true"
        />
        Limitations
      </h3>
      <ul class="list-disc space-y-1 pl-5 text-xs text-text">
        <li
          v-for="limit in LIMITATIONS"
          :key="limit"
        >
          {{ limit }}
        </li>
        <li
          v-for="note in manifest?.notes ?? []"
          :key="note.message"
        >
          {{ note.message }}
        </li>
      </ul>
    </section>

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
