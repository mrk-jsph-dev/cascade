<script setup lang="ts">
// Generate mode of an open project: implementation choices and the generated .NET solution. The
// engine regenerates the whole project after each change (useGeneration); the views show its
// scaffold settings, dependencies, compatibility checks, source files and the export. Settings
// are part of the document and go through the shared studio session like every other edit.
import { summarizeDocument } from '@cascade/model'
import { Blocks, Boxes, Code, Download, FileArchive, PanelLeft, PanelRight, ShieldCheck } from '@lucide/vue'
import { computed, onMounted, ref } from 'vue'
import type { GenerateIssue } from '~/components/generate/GenerateIssueList.vue'
import { Button } from '~/components/ui/button'
import { useGeneration } from '~/composables/useGeneration'
import { useLayoutTier } from '~/composables/useLayoutTier'
import { provideStudio, useStudio } from '~/composables/useStudio'
import { categoriesOf, countIssues } from '~/generation/profiles'
import type { Command } from '~/studio/commands'
import { commandForFix } from '~/studio/fixes'
import { commandForImplementationFix } from '~/studio/implementationCommands'
import { blocksGeneration } from '~/validation/issueRules'

type GenerateView = 'scaffold' | 'dependencies' | 'compatibility' | 'code' | 'export'

const route = useRoute()
const projectId = String(route.params.id)
const studio = useStudio(projectId)
provideStudio(studio)
const { state, document: doc } = studio
const generation = useGeneration(doc)
const tier = useLayoutTier()
const modes = useProjectModes(projectId)

onMounted(() => studio.load())

const ready = computed(() => (state.value.status === 'ready' && doc.value ? { document: doc.value } : null))
useSeoMeta({ title: () => `${doc.value?.name ?? 'Project'} · Generate · Cascade` })

const saveState = computed(() => (ready.value ? studio.saveStatus.value.state : undefined))
const savedAt = computed(() => studio.saveStatus.value.savedAt ?? undefined)

const view = ref<GenerateView>('scaffold')
const views = [
  { value: 'scaffold', label: 'Scaffold Studio', icon: Blocks },
  { value: 'dependencies', label: 'Dependency Studio', icon: Boxes },
  { value: 'compatibility', label: 'Compatibility', icon: ShieldCheck },
  { value: 'code', label: 'Code Blueprint', icon: Code },
  { value: 'export', label: 'Export', icon: FileArchive },
]
const summaryOpen = ref(false)
const checksOpen = ref(true)

const editReason = computed(() => {
  if (studio.lockedElsewhere.value) return 'This project is open in another tab; change settings there.'
  if (studio.narrow.value) return 'Changing settings needs a wider window (at least 1024 px).'
  return undefined
})

const preview = computed(() => generation.preview.value)
const catalog = computed(() => generation.catalog.value)

function nodeName(nodeId: string | undefined): string | undefined {
  return nodeId ? doc.value?.nodes.find(n => n.id === nodeId)?.name ?? nodeId : undefined
}

/** Compatibility issues, plus the validation errors that stop generation. */
const issues = computed<GenerateIssue[]>(() => {
  const current = preview.value
  if (!current) return []
  const blocking = current.validation.issues
    .filter(blocksGeneration)
    .map((i, index): GenerateIssue => ({
      key: `v-${index}`,
      code: i.code,
      severity: i.severity,
      scope: i.scope,
      message: i.message,
      subject: nodeName(i.target.nodeId),
      fix: i.fix,
      fixDisabledReason: editReason.value,
    }))
  const compatibility = current.compatibility.issues.map((i, index): GenerateIssue => ({
    key: `c-${index}`,
    code: i.code,
    severity: i.severity,
    message: i.message,
    subject: nodeName(i.nodeId) ?? i.packageId ?? i.category,
    fix: i.fix,
    fixDisabledReason: editReason.value,
  }))
  return [...blocking, ...compatibility]
})

const counts = computed(() => countIssues(issues.value))

const blockedReason = computed(() => {
  if (generation.status.value === 'unavailable') return generation.error.value ?? 'The engine is unavailable.'
  if (!preview.value) return 'Generating…'
  if (preview.value.blocked) return `Resolve ${counts.value.errors} blocking issue${counts.value.errors === 1 ? '' : 's'} first (see Compatibility).`
  return undefined
})

function execute(command: Command): void {
  studio.execute(command)
}

function applyFix(issue: GenerateIssue): void {
  if (!issue.fix || !catalog.value || !preview.value) return
  const profiles = preview.value.profiles
  const command = commandForImplementationFix(issue.fix, {
    profiles: catalog.value.dependencies.profiles,
    categoriesOf: nodeId => categoriesOf(profiles, nodeId),
  }) ?? commandForFix(issue.fix)
  if (command) studio.execute(command)
}

const summary = computed(() => (doc.value ? summarizeDocument(doc.value) : null))
const summaryItems = computed(() => {
  const counts = summary.value?.byKind ?? {}
  return [
    { label: 'Projects generated', value: preview.value?.manifest?.profiles.length ?? 0 },
    { label: 'Services and workers', value: (counts.service ?? 0) + (counts.worker ?? 0) },
    { label: 'Databases', value: counts.database ?? 0 },
    { label: 'Brokers', value: counts.broker ?? 0 },
    { label: 'Contracts', value: doc.value?.contracts.length ?? 0 },
    { label: 'Files', value: preview.value?.manifest ? preview.value.manifest.files.length + 1 : 0 },
  ]
})

const statusLabel = computed(() => {
  switch (generation.status.value) {
    case 'starting': return 'Starting the generator…'
    case 'generating': return 'Regenerating…'
    case 'unavailable': return 'Generator unavailable'
    default: return preview.value?.blocked ? 'Blocked' : 'Ready'
  }
})
</script>

<template>
  <div class="flex h-dvh flex-col bg-canvas">
    <AppHeader
      :tabs="modes"
      active-mode="generate"
      :save-state="saveState"
      :saved-at="savedAt"
    >
      <template #actions>
        <IconButton
          label="Go to export"
          :icon="Download"
          variant="outline"
          size="icon-lg"
          :disabled-reason="blockedReason"
          @click="view = 'export'"
        />
      </template>
    </AppHeader>

    <template v-if="ready">
      <ProjectBar
        :title="`${ready.document.name} (Code scaffold)`"
        :subtitle="ready.document.description"
        back-to="/app"
        back-label="Back to projects"
      >
        <template #info>
          <p class="text-xs text-text-muted">
            Code scaffold is still available and generates .NET projects only: a .NET solution with Docker Compose from this architecture, generated in this browser, with sample business logic. The technical plan package comes from Generate plan on the Design page.
          </p>
        </template>
        <template #controls>
          <IconButton
            v-if="tier !== 'wide'"
            label="Show architecture summary"
            :icon="PanelLeft"
            variant="outline"
            size="icon-lg"
            :expanded="summaryOpen"
            @click="summaryOpen = true"
          />
          <IconButton
            v-if="tier !== 'wide' || !checksOpen"
            label="Show generation checks"
            :icon="PanelRight"
            variant="outline"
            size="icon-lg"
            :expanded="checksOpen"
            @click="checksOpen = true"
          />
          <ViewSwitcher
            v-model="view"
            :views="views"
          />
          <FullscreenToggle />
        </template>
      </ProjectBar>

      <p
        v-if="editReason"
        role="status"
        class="border-b border-messaging/50 bg-messaging/10 px-5 py-2 text-sm text-text"
      >
        {{ editReason }} You can still review and download the generated project.
      </p>

      <PanelLayout
        v-model:left-open="summaryOpen"
        v-model:right-open="checksOpen"
        auto-save-id="cascade:layout:generate"
        left-label="Architecture summary"
        right-label="Generation checks"
      >
        <template #left>
          <SidePanel
            title="Architecture summary"
            :icon="Blocks"
            :closable="false"
          >
            <dl
              v-if="summary"
              class="grid grid-cols-2 gap-2 text-xs"
            >
              <div
                v-for="item in summaryItems"
                :key="item.label"
                class="rounded border border-line px-2 py-1"
              >
                <dt class="text-text-muted">
                  {{ item.label }}
                </dt>
                <dd class="font-mono text-base text-text">
                  {{ item.value }}
                </dd>
              </div>
            </dl>
            <p
              class="mt-4 flex items-center gap-2 text-xs"
              role="status"
              aria-live="polite"
            >
              <StatusBadge
                :status="generation.status.value === 'unavailable' || preview?.blocked ? 'failed' : generation.status.value === 'ready' ? 'healthy' : 'info'"
                :label="statusLabel"
              />
            </p>
            <Button
              v-if="generation.status.value === 'unavailable'"
              variant="link"
              size="sm"
              class="mt-1 h-auto p-0"
              @click="generation.retry()"
            >
              Retry
            </Button>
          </SidePanel>
        </template>

        <template #center>
          <!-- Focusable so the keyboard can scroll it: some views (a report without fixes) contain
               no focusable element of their own. -->
          <main
            id="main"
            tabindex="0"
            class="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
          >
            <h2 class="mb-4 text-lg font-semibold text-text">
              {{ views.find(v => v.value === view)?.label }}
            </h2>
            <StateMessage
              v-if="!preview || !catalog"
              :kind="generation.status.value === 'unavailable' ? 'error' : 'loading'"
              :title="generation.status.value === 'unavailable' ? 'The generator could not start' : 'Generating the project…'"
              :description="generation.error.value ?? undefined"
            />
            <template v-else>
              <ScaffoldView
                v-if="view === 'scaffold'"
                :doc="ready.document"
                :catalog="catalog"
                :manifest="preview.manifest"
                :edit-reason="editReason"
                @execute="execute"
              />
              <DependenciesView
                v-else-if="view === 'dependencies'"
                :doc="ready.document"
                :catalog="catalog"
                :preview="preview"
                :edit-reason="editReason"
                @execute="execute"
              />
              <CompatibilityView
                v-else-if="view === 'compatibility'"
                :doc="ready.document"
                :catalog="catalog"
                :preview="preview"
                :issues="issues"
                @fix="applyFix"
              />
              <template v-else-if="view === 'code'">
                <CodeView
                  v-if="preview.manifest"
                  :doc="ready.document"
                  :preview="preview"
                />
                <StateMessage
                  v-else
                  kind="empty"
                  title="Nothing to show yet"
                  :description="blockedReason"
                />
              </template>
              <ExportView
                v-else
                :doc="ready.document"
                :generated="generation.generated.value ?? ready.document"
                :catalog="catalog"
                :preview="preview"
                :blocked-reason="blockedReason"
                :archive="generation.archive"
              />
            </template>
          </main>
        </template>

        <template #right>
          <SidePanel
            title="Generation checks"
            :icon="ShieldCheck"
            :closable="tier === 'wide'"
            @close="checksOpen = false"
          >
            <p
              class="mb-3 text-xs"
              :class="counts.errors > 0 ? 'text-failure' : 'text-text-muted'"
            >
              {{ counts.errors }} blocking · {{ counts.warnings }} warning{{ counts.warnings === 1 ? '' : 's' }}
            </p>
            <GenerateIssueList
              :issues="issues"
              empty-text="Ready to generate."
              @fix="applyFix"
            />
          </SidePanel>
        </template>
      </PanelLayout>
    </template>

    <main
      v-else
      id="main"
      class="grid flex-1 place-items-center p-6"
    >
      <StateMessage
        v-if="state.status === 'loading' || state.status === 'ready'"
        kind="loading"
        title="Opening project…"
      />
      <StateMessage
        v-else-if="state.status === 'missing'"
        kind="error"
        title="Project not found"
        description="It may have been deleted, or it was saved in a different browser or browser profile."
      >
        <template #actions>
          <Button as-child>
            <NuxtLink to="/app">
              Back to projects
            </NuxtLink>
          </Button>
        </template>
      </StateMessage>
      <StateMessage
        v-else-if="state.status === 'unavailable'"
        kind="unsupported"
        title="Browser storage is unavailable"
        description="Cascade saves projects in this browser's IndexedDB, which is disabled here. Allow site data for this site and reload."
      />
      <StateMessage
        v-else-if="state.status === 'damaged'"
        kind="error"
        title="This project could not be read"
        description="Open it in Design to restore a valid revision or export the damaged file."
      >
        <template #actions>
          <Button as-child>
            <NuxtLink :to="`/app/p/${encodeURIComponent(projectId)}/design`">
              Open in Design
            </NuxtLink>
          </Button>
        </template>
      </StateMessage>
    </main>
  </div>
</template>
