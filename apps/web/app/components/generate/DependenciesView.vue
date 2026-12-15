<script setup lang="ts">
/**
 * Dependency Studio: global options per category, a tested profile to start from, per-component
 * overrides with their provenance, and package versions (catalog default or pinned). Every change
 * is an undoable command; the engine re-checks compatibility after each one.
 */
import type { CascadeDocument } from '@cascade/model'
import { Boxes, Layers, RotateCcw, SlidersHorizontal } from '@lucide/vue'
import { computed, ref } from 'vue'
import { Button } from '~/components/ui/button'
import type { CatalogBundle, GenerationPreview, NodeProfile, Provenance } from '~/engine/generation'
import { categoryLabel, globalChoice, packageRows, PROVENANCE_LABEL } from '~/generation/profiles'
import type { Command } from '~/studio/commands'
import {
  applyProfile, clearOverrideOption, GLOBAL_SCOPE, removePackagePin, setImplementationOption, setPackagePin,
} from '~/studio/implementationCommands'

const props = defineProps<{
  doc: CascadeDocument
  catalog: CatalogBundle
  preview: GenerationPreview
  editReason?: string
}>()
const emit = defineEmits<{ execute: [command: Command] }>()

const dependencies = computed(() => props.catalog.dependencies)
const global = computed(() => props.doc.implementation.global)

const categories = computed(() => dependencies.value.categories.map(category => ({
  category,
  choice: globalChoice(props.catalog, global.value.options, category.id),
  options: dependencies.value.options
    .filter(o => o.category === category.id)
    .map(o => ({ value: o.id, label: o.status === 'supported' ? o.label : `${o.label} (unavailable)`, disabled: o.status !== 'supported' })),
})))

const profile = ref(dependencies.value.profiles[0]?.id ?? '')
const profileOptions = computed(() => dependencies.value.profiles.map(p => ({ value: p.id, label: p.label })))
const selectedProfile = computed(() => dependencies.value.profiles.find(p => p.id === profile.value))

function nodeName(nodeId: string): string {
  return props.doc.nodes.find(n => n.id === nodeId)?.name ?? nodeId
}

const components = computed(() => props.preview.profiles.map((p: NodeProfile) => ({ profile: p, name: nodeName(p.nodeId) })))

const packages = computed(() => packageRows(props.preview.compatibility))

function versionOptions(packageId: string): Array<{ value: string, label: string, disabled?: boolean }> {
  const entry = dependencies.value.packages.find(p => p.id.toLowerCase() === packageId.toLowerCase())
  return (entry?.versions ?? []).map(v => ({
    value: v.version,
    label: `${v.version} · ${v.status}${v.advisories.length > 0 ? ` · ${v.advisories.length} advisor${v.advisories.length === 1 ? 'y' : 'ies'}` : ''}`,
  }))
}

function recommended(packageId: string): string | undefined {
  return dependencies.value.packages.find(p => p.id.toLowerCase() === packageId.toLowerCase())?.versions.find(v => v.status === 'recommended')?.version
}

function license(packageId: string): string {
  return dependencies.value.packages.find(p => p.id.toLowerCase() === packageId.toLowerCase())?.license ?? 'unknown'
}

const PROVENANCE_CLASS: Record<Provenance, string> = {
  default: 'text-text-muted',
  inherited: 'text-text',
  overridden: 'text-messaging',
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <section aria-labelledby="profile-title">
      <h3
        id="profile-title"
        class="mb-2 flex items-center gap-2 text-sm font-semibold text-text"
      >
        <Layers
          class="size-4 text-mint"
          aria-hidden="true"
        />
        Tested profiles
      </h3>
      <p class="mb-2 text-xs text-text-muted">
        Each profile is a combination of options Cascade builds, tests and runs in CI for every example architecture. Combinations outside them are blocked.
      </p>
      <div class="flex flex-wrap items-end gap-3">
        <div class="min-w-64 flex-1">
          <SelectField
            label="Profile"
            :value="profile"
            :options="profileOptions"
            :help="selectedProfile?.description"
            @commit="profile = $event"
          />
        </div>
        <DisabledReason
          v-slot="{ describedBy }"
          :reason="editReason"
        >
          <Button
            variant="outline"
            :disabled="editReason !== undefined || !selectedProfile"
            :aria-describedby="describedBy"
            @click="selectedProfile && emit('execute', applyProfile(selectedProfile, GLOBAL_SCOPE))"
          >
            Apply to all components
          </Button>
        </DisabledReason>
      </div>
    </section>

    <section aria-labelledby="global-title">
      <h3
        id="global-title"
        class="mb-2 flex items-center gap-2 text-sm font-semibold text-text"
      >
        <SlidersHorizontal
          class="size-4 text-mint"
          aria-hidden="true"
        />
        Global defaults
      </h3>
      <div class="grid gap-x-6 sm:grid-cols-2">
        <SelectField
          v-for="row in categories"
          :key="row.category.id"
          :label="row.category.label"
          :value="row.choice.option"
          :options="row.options"
          :help="`${row.category.description} ${row.choice.provenance === 'default' ? '(catalog default)' : ''}`"
          :disabled="editReason !== undefined"
          @commit="emit('execute', setImplementationOption(GLOBAL_SCOPE, row.category.id, $event))"
        />
      </div>
    </section>

    <section aria-labelledby="overrides-title">
      <h3
        id="overrides-title"
        class="mb-2 flex items-center gap-2 text-sm font-semibold text-text"
      >
        <SlidersHorizontal
          class="size-4 text-mint"
          aria-hidden="true"
        />
        Component overrides
      </h3>
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs">
          <caption class="sr-only">
            Effective options of each generated component and where they come from
          </caption>
          <thead class="text-text-muted">
            <tr>
              <th
                scope="col"
                class="py-1 pr-3 font-medium"
              >
                Component
              </th>
              <th
                scope="col"
                class="py-1 pr-3 font-medium"
              >
                Category
              </th>
              <th
                scope="col"
                class="py-1 pr-3 font-medium"
              >
                Option
              </th>
              <th
                scope="col"
                class="py-1 pr-3 font-medium"
              >
                Source
              </th>
              <th
                scope="col"
                class="py-1 font-medium"
              >
                <span class="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <template
              v-for="component in components"
              :key="component.profile.nodeId"
            >
              <tr
                v-for="(option, index) in component.profile.options"
                :key="option.category"
                class="border-t border-line"
              >
                <th
                  scope="row"
                  class="py-1 pr-3 align-top font-medium text-text"
                >
                  <span v-if="index === 0">{{ component.name }}</span>
                  <span
                    v-else
                    class="sr-only"
                  >{{ component.name }}</span>
                </th>
                <td class="py-1 pr-3 text-text-muted">
                  {{ categoryLabel(catalog, option.category) }}
                </td>
                <td class="py-1 pr-3">
                  <label
                    class="sr-only"
                    :for="`override-${component.profile.nodeId}-${option.category}`"
                  >{{ categoryLabel(catalog, option.category) }} for {{ component.name }}</label>
                  <select
                    :id="`override-${component.profile.nodeId}-${option.category}`"
                    class="rounded border border-control-border bg-panel px-1.5 py-0.5 text-xs text-text"
                    :value="option.option"
                    :disabled="editReason !== undefined"
                    @change="emit('execute', setImplementationOption(component.profile.nodeId, option.category, ($event.target as HTMLSelectElement).value, 'Override option'))"
                  >
                    <option
                      v-for="choice in catalog.dependencies.options.filter(o => o.category === option.category)"
                      :key="choice.id"
                      :value="choice.id"
                      :disabled="choice.status !== 'supported'"
                    >
                      {{ choice.label }}
                    </option>
                  </select>
                </td>
                <td
                  class="py-1 pr-3"
                  :class="PROVENANCE_CLASS[option.provenance]"
                >
                  {{ PROVENANCE_LABEL[option.provenance] }}
                </td>
                <td class="py-1 text-right">
                  <IconButton
                    v-if="option.provenance === 'overridden'"
                    :label="`Reset ${categoryLabel(catalog, option.category)} of ${component.name} to the global choice`"
                    :icon="RotateCcw"
                    size="icon-xs"
                    :disabled-reason="editReason"
                    @click="emit('execute', clearOverrideOption(component.profile.nodeId, option.category))"
                  />
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
      <p class="mt-2 text-xs text-text-muted">
        Each component lists only the categories it uses: data access needs a database connection, messaging a broker connection, and the cache client a cache connection.
      </p>
    </section>

    <section aria-labelledby="packages-title">
      <h3
        id="packages-title"
        class="mb-2 flex items-center gap-2 text-sm font-semibold text-text"
      >
        <Boxes
          class="size-4 text-mint"
          aria-hidden="true"
        />
        Packages
      </h3>
      <p class="mb-2 text-xs text-text-muted">
        Versions are from the catalog snapshot of {{ dependencies.advisorySnapshotDate }}, including known advisories as of that date; Cascade does not check for new advisories live.
      </p>
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs">
          <caption class="sr-only">
            Packages the generated projects reference
          </caption>
          <thead class="text-text-muted">
            <tr>
              <th
                scope="col"
                class="py-1 pr-3 font-medium"
              >
                Package
              </th>
              <th
                scope="col"
                class="py-1 pr-3 font-medium"
              >
                Version
              </th>
              <th
                scope="col"
                class="py-1 pr-3 font-medium"
              >
                License
              </th>
              <th
                scope="col"
                class="py-1 pr-3 font-medium"
              >
                Used by
              </th>
              <th
                scope="col"
                class="py-1 font-medium"
              >
                <span class="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in packages"
              :key="row.packageId"
              class="border-t border-line"
            >
              <th
                scope="row"
                class="py-1 pr-3 font-mono font-normal text-text"
              >
                {{ row.packageId }}
              </th>
              <td class="py-1 pr-3">
                <label
                  class="sr-only"
                  :for="`pin-${row.packageId}`"
                >Version of {{ row.packageId }}</label>
                <select
                  :id="`pin-${row.packageId}`"
                  class="rounded border border-control-border bg-panel px-1.5 py-0.5 font-mono text-xs text-text"
                  :value="row.versions[0]"
                  :disabled="editReason !== undefined"
                  @change="emit('execute', setPackagePin(GLOBAL_SCOPE, row.packageId, ($event.target as HTMLSelectElement).value))"
                >
                  <option
                    v-for="version in versionOptions(row.packageId)"
                    :key="version.value"
                    :value="version.value"
                  >
                    {{ version.label }}
                  </option>
                  <option
                    v-if="!versionOptions(row.packageId).some(v => v.value === row.versions[0])"
                    :value="row.versions[0]"
                  >
                    {{ row.versions[0] }} · not in the catalog
                  </option>
                </select>
                <span
                  class="ml-2"
                  :class="PROVENANCE_CLASS[row.provenance]"
                >{{ row.provenance === 'default' ? 'catalog' : PROVENANCE_LABEL[row.provenance].toLowerCase() }}</span>
              </td>
              <td class="py-1 pr-3 text-text-muted">
                {{ license(row.packageId) }}
              </td>
              <td class="py-1 pr-3 text-text-muted">
                {{ row.projects.length === 1 ? row.projects[0] : `${row.projects.length} projects` }}
              </td>
              <td class="py-1 text-right">
                <IconButton
                  v-if="row.provenance !== 'default' && doc.implementation.global.packageVersions.some(p => p.packageId.toLowerCase() === row.packageId.toLowerCase())"
                  :label="`Use the catalog version of ${row.packageId} (${recommended(row.packageId)})`"
                  :icon="RotateCcw"
                  size="icon-xs"
                  :disabled-reason="editReason"
                  @click="emit('execute', removePackagePin(GLOBAL_SCOPE, row.packageId))"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
