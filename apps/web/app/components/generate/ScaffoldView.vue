<script setup lang="ts">
/**
 * Scaffold Studio: the technology ecosystem, the deployment target, which parts the project
 * includes, and the project structure that results. Ecosystems and targets that are not available
 * yet stay listed and disabled with their reason.
 */
import type { CascadeDocument, IncludeOptions } from '@cascade/model'
import { Check, Cloud, Code, FolderTree, Package } from '@lucide/vue'
import { computed } from 'vue'
import type { CatalogBundle, GenerationManifest } from '~/engine/generation'
import { setDeploymentTarget, setInclude } from '~/studio/implementationCommands'
import type { Command } from '~/studio/commands'

const props = defineProps<{
  doc: CascadeDocument
  catalog: CatalogBundle
  manifest?: GenerationManifest
  /** Why settings cannot be edited here; undefined when they can. */
  editReason?: string
}>()
const emit = defineEmits<{ execute: [command: Command] }>()

const include = computed(() => props.doc.implementation.global.include)
const target = computed(() => props.doc.implementation.deployment.target)
const framework = computed(() => props.catalog.dependencies.targetFrameworks.find(f => f.status === 'recommended'))
const selectedTarget = computed(() => props.catalog.providers.targets.find(t => t.id === target.value))

const PARTS: ReadonlyArray<{ key: keyof IncludeOptions, label: string, help: string, unavailable?: string }> = [
  { key: 'tests', label: 'Tests', help: 'xUnit v3 contract tests and smoke tests that run against the Compose stack.' },
  { key: 'openTelemetry', label: 'OpenTelemetry', help: 'Traces, metrics and logs over OTLP, with an Aspire Dashboard container.' },
  { key: 'ci', label: 'GitHub Actions CI', help: 'Build, test, package checks and a Compose smoke test, with actions pinned to commit SHAs.' },
  { key: 'devContainer', label: 'Dev container', help: 'A .NET SDK dev container with Docker access.' },
  { key: 'docs', label: 'Documentation', help: 'Every project includes a README with run steps, versions and what is sample code.', unavailable: 'The README is always generated; separate documentation is not generated yet.' },
  { key: 'sampleSeed', label: 'Sample data', help: 'Seed data for the databases.', unavailable: 'Seed data is not generated yet; operations create sample rows when called.' },
]

const projects = computed(() => {
  const files = props.manifest?.files ?? []
  const folders = new Map<string, number>()
  for (const file of files) {
    const match = /^(src|tests)\/([^/]+)\//.exec(file.path)
    if (match) folders.set(`${match[1]}/${match[2]}`, (folders.get(`${match[1]}/${match[2]}`) ?? 0) + 1)
  }
  return [...folders.entries()].map(([path, count]) => ({ path, count }))
})
</script>

<template>
  <div class="flex flex-col gap-6">
    <section aria-labelledby="ecosystem-title">
      <h3
        id="ecosystem-title"
        class="mb-2 flex items-center gap-2 text-sm font-semibold text-text"
      >
        <Code
          class="size-4 text-mint"
          aria-hidden="true"
        />
        Technology ecosystem
      </h3>
      <div
        role="radiogroup"
        aria-labelledby="ecosystem-title"
        class="grid grid-cols-2 gap-2 sm:grid-cols-5"
      >
        <DisabledReason
          v-for="adapter in catalog.dependencies.adapters"
          :key="adapter.id"
          v-slot="{ describedBy }"
          :reason="adapter.status === 'supported' ? undefined : adapter.reason"
        >
          <button
            type="button"
            role="radio"
            :aria-checked="doc.implementation.global.ecosystem === adapter.id"
            :aria-disabled="adapter.status !== 'supported'"
            :aria-describedby="describedBy"
            class="flex w-full items-center justify-center gap-2 rounded-md border px-3 py-3 text-sm"
            :class="doc.implementation.global.ecosystem === adapter.id ? 'border-mint bg-mint-soft text-text' : adapter.status !== 'supported' ? 'cursor-not-allowed border-dashed border-control-border text-text-muted' : 'border-control-border text-text'"
          >
            <Check
              v-if="doc.implementation.global.ecosystem === adapter.id"
              class="size-4 text-mint"
              aria-hidden="true"
            />
            {{ adapter.label }}
            <span
              v-if="adapter.status !== 'supported'"
              class="text-2xs"
            >(planned)</span>
          </button>
        </DisabledReason>
      </div>
      <p
        v-if="framework"
        class="mt-2 text-xs text-text-muted"
      >
        {{ framework.label }}: {{ framework.note }} Supported until {{ framework.supportEnds }}.
      </p>
    </section>

    <section aria-labelledby="target-title">
      <h3
        id="target-title"
        class="mb-2 flex items-center gap-2 text-sm font-semibold text-text"
      >
        <Cloud
          class="size-4 text-mint"
          aria-hidden="true"
        />
        Deployment target
      </h3>
      <div
        role="radiogroup"
        aria-labelledby="target-title"
        class="grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        <DisabledReason
          v-for="option in catalog.providers.targets"
          :key="option.id"
          v-slot="{ describedBy }"
          :reason="option.status !== 'supported' ? option.reason : editReason"
        >
          <button
            type="button"
            role="radio"
            :aria-checked="target === option.id"
            :aria-disabled="option.status !== 'supported' || editReason !== undefined"
            :aria-describedby="describedBy"
            class="flex w-full items-center justify-center gap-2 rounded-md border px-3 py-3 text-sm"
            :class="target === option.id ? 'border-mint bg-mint-soft text-text' : option.status !== 'supported' ? 'cursor-not-allowed border-dashed border-control-border text-text-muted' : 'border-control-border text-text'"
            @click="option.status === 'supported' && !editReason && target !== option.id && emit('execute', setDeploymentTarget(option.id))"
          >
            <Check
              v-if="target === option.id"
              class="size-4 text-mint"
              aria-hidden="true"
            />
            {{ option.label }}
            <span
              v-if="option.status !== 'supported'"
              class="text-2xs"
            >(planned)</span>
          </button>
        </DisabledReason>
      </div>
      <ul
        v-if="selectedTarget"
        class="mt-3 grid gap-1 text-xs sm:grid-cols-2"
        :aria-label="`How ${selectedTarget.label} hosts each component`"
      >
        <li
          v-for="mapping in selectedTarget.mappings"
          :key="mapping.semantics"
          class="flex justify-between gap-2 rounded border border-line px-2 py-1"
        >
          <span class="text-text-muted">{{ mapping.semantics.replace(':', ' · ') }}</span>
          <span class="text-text">{{ mapping.label }}</span>
        </li>
      </ul>
    </section>

    <section aria-labelledby="parts-title">
      <h3
        id="parts-title"
        class="mb-2 flex items-center gap-2 text-sm font-semibold text-text"
      >
        <Package
          class="size-4 text-mint"
          aria-hidden="true"
        />
        Project parts
      </h3>
      <div class="grid gap-x-6 sm:grid-cols-2">
        <SwitchField
          v-for="part in PARTS"
          :key="part.key"
          :label="part.label"
          :help="part.unavailable ?? part.help"
          :value="part.unavailable ? part.key === 'docs' : include[part.key]"
          :disabled="part.unavailable !== undefined || editReason !== undefined"
          @commit="emit('execute', setInclude(part.key, $event))"
        />
      </div>
    </section>

    <section
      v-if="manifest"
      aria-labelledby="structure-title"
    >
      <h3
        id="structure-title"
        class="mb-2 flex items-center gap-2 text-sm font-semibold text-text"
      >
        <FolderTree
          class="size-4 text-mint"
          aria-hidden="true"
        />
        Project structure
      </h3>
      <p class="mb-2 font-mono text-xs text-text-muted">
        {{ manifest.root }}/ · {{ manifest.targetFramework }} · {{ manifest.files.length }} files
      </p>
      <ul class="grid gap-1 font-mono text-xs sm:grid-cols-2">
        <li
          v-for="project in projects"
          :key="project.path"
          class="flex justify-between rounded border border-line px-2 py-1"
        >
          <span class="text-text">{{ project.path }}/</span>
          <span class="text-text-muted">{{ project.count }} files</span>
        </li>
      </ul>
    </section>
  </div>
</template>
