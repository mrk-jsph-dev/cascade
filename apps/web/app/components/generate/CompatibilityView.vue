<script setup lang="ts">
/**
 * Compatibility: blocking conflicts, warnings and notes from the engine's checks, each with its
 * fix; the tested profiles covering each component; and the package graph (project → packages).
 */
import type { CascadeDocument } from '@cascade/model'
import { Network, ShieldCheck } from '@lucide/vue'
import { computed } from 'vue'
import type { CatalogBundle, GenerationPreview, LicenseClass } from '~/engine/generation'
import { projectGraph } from '~/generation/profiles'
import type { GenerateIssue } from './GenerateIssueList.vue'

const props = defineProps<{
  doc: CascadeDocument
  catalog: CatalogBundle
  preview: GenerationPreview
  issues: GenerateIssue[]
}>()
const emit = defineEmits<{ fix: [issue: GenerateIssue] }>()

function nodeName(nodeId: string | undefined): string | undefined {
  return nodeId ? props.doc.nodes.find(n => n.id === nodeId)?.name ?? nodeId : undefined
}

function profileLabel(id: string): string {
  return props.catalog.dependencies.profiles.find(p => p.id === id)?.label ?? id
}

const coverage = computed(() => props.preview.compatibility.profiles.map(p => ({
  name: nodeName(p.nodeId) ?? p.nodeId,
  profiles: p.profileIds.map(profileLabel),
})))

const graph = computed(() => projectGraph(props.preview.compatibility).map(p => ({ ...p, name: nodeName(p.nodeId) })))

const LICENSE_TEXT: Record<LicenseClass, string> = {
  'permissive': 'permissive',
  'weak-copyleft': 'weak copyleft',
  'strong-copyleft': 'strong copyleft',
  'commercial': 'vendor terms',
  'unknown': 'unknown license',
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <section aria-labelledby="checks-title">
      <h3
        id="checks-title"
        class="mb-2 text-sm font-semibold text-text"
      >
        Checks
      </h3>
      <GenerateIssueList
        :issues="issues"
        empty-text="No conflicts: every component uses a tested combination and catalog versions."
        @fix="emit('fix', $event)"
      />
    </section>

    <section aria-labelledby="coverage-title">
      <h3
        id="coverage-title"
        class="mb-2 flex items-center gap-2 text-sm font-semibold text-text"
      >
        <ShieldCheck
          class="size-4 text-mint"
          aria-hidden="true"
        />
        Tested profiles per component
      </h3>
      <ul class="grid gap-1 text-xs sm:grid-cols-2">
        <li
          v-for="row in coverage"
          :key="row.name"
          class="flex justify-between gap-2 rounded border border-line px-2 py-1"
        >
          <span class="text-text">{{ row.name }}</span>
          <StatusBadge
            v-if="row.profiles.length > 0"
            status="healthy"
            :label="row.profiles.join(', ')"
          />
          <StatusBadge
            v-else
            status="failed"
            label="No tested profile"
          />
        </li>
      </ul>
    </section>

    <section aria-labelledby="graph-title">
      <h3
        id="graph-title"
        class="mb-2 flex items-center gap-2 text-sm font-semibold text-text"
      >
        <Network
          class="size-4 text-mint"
          aria-hidden="true"
        />
        Package graph
      </h3>
      <ul class="flex flex-col gap-2">
        <li
          v-for="project in graph"
          :key="project.project"
          class="rounded-md border border-line px-3 py-2"
        >
          <p class="text-sm text-text">
            <span class="font-mono">{{ project.project }}</span>
            <span
              v-if="project.name"
              class="text-text-muted"
            > · {{ project.name }}</span>
          </p>
          <p
            v-if="project.packages.length === 0"
            class="text-xs text-text-muted"
          >
            No package references.
          </p>
          <ul
            v-else
            class="mt-1 flex flex-wrap gap-1"
            :aria-label="`Packages of ${project.project}`"
          >
            <li
              v-for="use in project.packages"
              :key="use.packageId"
              class="rounded border px-1.5 py-0.5 font-mono text-2xs"
              :class="use.status === 'blocked' || use.licenseClass === 'unknown' ? 'border-failure/60 text-failure' : use.status === undefined || use.status === 'untested' || use.licenseClass !== 'permissive' ? 'border-messaging/60 text-text' : 'border-line text-text'"
            >
              {{ use.packageId }} {{ use.version }}
              <span class="text-text-muted">· {{ use.status ?? 'not in catalog' }} · {{ LICENSE_TEXT[use.licenseClass] }}</span>
            </li>
          </ul>
        </li>
      </ul>
    </section>
  </div>
</template>
