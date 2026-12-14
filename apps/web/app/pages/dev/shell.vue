<script setup lang="ts">
// Development-only page (excluded from production builds): the studio shell assembled from the
// real shell components with sample content, to compare against the approved design and to run
// accessibility checks. Every control here is functional or disabled with a stated reason.
import {
  Activity, Box, CircleCheck, Code, Cog, Database, Download, FileCode, Globe, Inbox, Layers,
  PanelLeft, PanelRight, Play, PencilRuler, Search, Settings, ShieldCheck, Zap,
} from '@lucide/vue'
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'
import type { ComponentTone } from '~/components/common/ComponentTile.vue'
import { Badge } from '~/components/ui/badge'
import { Input } from '~/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import { Switch } from '~/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import { useLayoutTier } from '~/composables/useLayoutTier'

const route = useRoute()
const activeMode = computed(() => (typeof route.query.mode === 'string' ? route.query.mode : 'design'))
const modes = [
  { id: 'design', label: 'Design', icon: PencilRuler, to: { query: { mode: 'design' } } },
  { id: 'simulate', label: 'Simulate', icon: Play, to: { query: { mode: 'simulate' } } },
  { id: 'generate', label: 'Generate', icon: Code, to: { query: { mode: 'generate' } } },
]

const savedAt = new Date(Date.now() - 2 * 60_000)
const view = ref('studio')
const views = [
  { value: 'studio', label: 'Architecture Studio', icon: Box },
  { value: 'validation', label: 'Validation', icon: ShieldCheck, disabledReason: 'Requires the validation engine.' },
]
const zoom = ref(1)

interface PaletteItem { title: string, description: string, icon: typeof Box, tone: ComponentTone }
const palette: Array<{ group: string, items: PaletteItem[] }> = [
  { group: 'Compute', items: [
    { title: 'API Gateway', description: 'Entry point, routing, rate limiting', icon: Layers, tone: 'neutral' },
    { title: 'Service', description: 'Business service (API or worker)', icon: Box, tone: 'compute' },
    { title: 'Worker', description: 'Background processing', icon: Cog, tone: 'compute' },
  ] },
  { group: 'Messaging', items: [
    { title: 'Message broker', description: 'Queues and topics, publish/subscribe', icon: Inbox, tone: 'messaging' },
  ] },
  { group: 'Storage', items: [
    { title: 'SQL database', description: 'Relational database', icon: Database, tone: 'storage' },
    { title: 'Cache', description: 'In-memory cache (Redis-compatible)', icon: Zap, tone: 'messaging' },
  ] },
  { group: 'Other', items: [
    { title: 'Traffic source', description: 'Generates simulated load', icon: Activity, tone: 'neutral' },
    { title: 'External dependency', description: 'Third-party HTTP API', icon: Globe, tone: 'neutral' },
  ] },
]
const search = ref('')
const filteredPalette = computed(() => {
  const term = search.value.trim().toLowerCase()
  return palette
    .map(section => ({ ...section, items: section.items.filter(item => !term || `${item.title} ${item.description}`.toLowerCase().includes(term)) }))
    .filter(section => section.items.length > 0)
})

const tier = useLayoutTier()
const paletteOpen = ref(false)
const inspectorOpen = ref(true)

// Focus management for the inspector toggle. In drawer tiers the toggle stays rendered, and the
// drawer returns focus to it on close. In the wide tier the panel's close button disappears with the
// panel, so focus is moved explicitly: to the toggle on close, and into the panel on open.
const inspectorToggle = useTemplateRef<{ focus: () => void }>('inspectorToggle')
const showInspectorToggle = computed(() => tier.value !== 'wide' || !inspectorOpen.value)

async function closeInspector(): Promise<void> {
  inspectorOpen.value = false
  await nextTick()
  inspectorToggle.value?.focus()
}

async function openInspector(): Promise<void> {
  inspectorOpen.value = true
  if (tier.value !== 'wide') return
  await nextTick()
  document.querySelector<HTMLElement>('[aria-label="Inspector"] [role="tab"][data-state="active"]')?.focus()
}
const service = ref({ name: 'Order Service', runtime: 'aspnetcore', replicas: 2, concurrency: 10, latencyMs: 120, failurePercent: 5, retry: true, maxAttempts: 3, backoff: 'exponential', initialDelayMs: 500, maxDelayMs: 5000 })
</script>

<template>
  <div class="flex h-dvh flex-col">
    <AppHeader
      :tabs="modes"
      :active-mode="activeMode"
      save-state="saved"
      :saved-at="savedAt"
    >
      <template #actions>
        <IconButton
          label="Run simulation"
          :icon="Play"
          variant="outline"
          size="icon-lg"
          disabled-reason="Simulation is not available in this preview."
        />
        <IconButton
          label="Export"
          :icon="Download"
          variant="outline"
          size="icon-lg"
          disabled-reason="Export is not available in this preview."
        />
        <IconButton
          label="Settings"
          :icon="Settings"
          variant="outline"
          size="icon-lg"
          disabled-reason="Settings are not available in this preview."
        />
      </template>
    </AppHeader>

    <ProjectBar
      title="E-commerce Platform (Virtual)"
      subtitle="Event-driven e-commerce with order processing, payment, and inventory."
      back-to="/"
      back-label="Back to home"
    >
      <template #info>
        <p class="text-text">
          Sample project used to preview the studio shell.
        </p>
        <p class="mt-1 text-text-muted">
          Stored locally in this browser. Nothing is uploaded.
        </p>
      </template>
      <template #controls>
        <IconButton
          v-if="tier !== 'wide'"
          label="Show components"
          :icon="PanelLeft"
          variant="outline"
          size="icon-lg"
          :expanded="paletteOpen"
          @click="paletteOpen = true"
        />
        <IconButton
          v-if="showInspectorToggle"
          ref="inspectorToggle"
          label="Show inspector"
          :icon="PanelRight"
          variant="outline"
          size="icon-lg"
          :expanded="inspectorOpen"
          @click="openInspector"
        />
        <ViewSwitcher
          v-model="view"
          :views="views"
        />
        <ZoomControl v-model="zoom" />
        <FullscreenToggle />
      </template>
    </ProjectBar>

    <PanelLayout
      v-model:left-open="paletteOpen"
      v-model:right-open="inspectorOpen"
      auto-save-id="cascade:layout:dev-shell"
      left-label="Components"
      right-label="Inspector"
    >
      <template #left>
        <SidePanel title="Components">
          <template #toolbar>
            <div class="relative">
              <Search
                class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted"
                aria-hidden="true"
              />
              <Input
                v-model="search"
                type="search"
                placeholder="Search components…"
                aria-label="Search components"
                class="h-10 pl-9 text-sm"
              />
            </div>
          </template>
          <CollapsibleSection
            v-for="section in filteredPalette"
            :key="section.group"
            :title="section.group"
          >
            <ul class="grid gap-2">
              <li
                v-for="item in section.items"
                :key="item.title"
              >
                <ComponentTile v-bind="item" />
              </li>
            </ul>
          </CollapsibleSection>
          <StateMessage
            v-if="filteredPalette.length === 0"
            kind="empty"
            title="No matching components"
            :description="`Nothing matches “${search}”.`"
          />
        </SidePanel>
      </template>

      <template #center>
        <div class="relative flex min-h-0 flex-1 flex-col bg-dot-grid">
          <StateMessage
            kind="empty"
            class="m-auto"
            title="Architecture canvas"
            description="The interactive canvas is not part of this shell preview."
          />
          <div class="mx-4 mb-4 grid grid-cols-[1.4fr_1fr] gap-6 rounded-lg border border-line bg-panel px-5 py-4">
            <section aria-label="Architecture summary">
              <h2 class="mb-3 text-sm font-semibold text-text">
                Architecture Summary
              </h2>
              <dl class="grid grid-cols-4 gap-3 text-center text-xs text-text">
                <div>
                  <dt class="text-text-muted">
                    Components
                  </dt><dd class="font-mono text-base">
                    5
                  </dd>
                </div>
                <div>
                  <dt class="text-text-muted">
                    Connections
                  </dt><dd class="font-mono text-base">
                    6
                  </dd>
                </div>
                <div>
                  <dt class="text-text-muted">
                    Services
                  </dt><dd class="font-mono text-base">
                    3
                  </dd>
                </div>
                <div>
                  <dt class="text-text-muted">
                    Databases
                  </dt><dd class="font-mono text-base">
                    1
                  </dd>
                </div>
              </dl>
            </section>
            <section
              aria-label="Validation"
              class="border-l border-line pl-6"
            >
              <h2 class="mb-2 text-sm font-semibold text-text">
                Validation
              </h2>
              <p class="flex items-center gap-2 text-xs text-mint">
                <CircleCheck
                  class="size-4"
                  aria-hidden="true"
                />No issues found
              </p>
              <p class="mt-1 text-2xs text-text-muted">
                Sample data; validation is not run in this preview.
              </p>
            </section>
          </div>
        </div>
      </template>

      <template #right>
        <SidePanel
          title="Order Service"
          :icon="Box"
          closable
          @close="closeInspector"
        >
          <template #badge>
            <Badge>Service</Badge>
          </template>
          <Tabs default-value="configuration">
            <TabsList>
              <TabsTrigger value="configuration">
                Configuration
              </TabsTrigger>
              <TabsTrigger value="resilience">
                Resilience
              </TabsTrigger>
              <TabsTrigger value="events">
                Events
              </TabsTrigger>
              <TabsTrigger value="advanced">
                Advanced
              </TabsTrigger>
            </TabsList>
            <TabsContent
              value="configuration"
              class="grid gap-4 pt-4"
            >
              <section class="grid gap-1">
                <h3 class="mb-1 text-base font-semibold text-text">
                  General
                </h3>
                <FieldRow label="Service name">
                  <template #default="{ id }">
                    <Input
                      :id="id"
                      v-model="service.name"
                    />
                  </template>
                </FieldRow>
                <FieldRow label="Runtime (virtual)">
                  <template #default="{ id }">
                    <Select v-model="service.runtime">
                      <SelectTrigger
                        :id="id"
                        class="w-full"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="aspnetcore">
                          ASP.NET Core
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </template>
                </FieldRow>
                <FieldRow label="Replicas">
                  <template #default="{ id }">
                    <NumberStepper
                      :id="id"
                      v-model="service.replicas"
                      :min="1"
                      :max="20"
                    />
                  </template>
                </FieldRow>
              </section>
              <section class="grid gap-1 border-t border-line pt-4">
                <h3 class="mb-1 text-base font-semibold text-text">
                  Processing
                </h3>
                <FieldRow label="Concurrency (workers per replica)">
                  <template #default="{ id }">
                    <NumberStepper
                      :id="id"
                      v-model="service.concurrency"
                      :min="1"
                      :max="256"
                    />
                  </template>
                </FieldRow>
                <FieldRow
                  label="Base processing latency"
                  unit="ms"
                  help="Median time a worker spends on one request, excluding downstream calls."
                >
                  <template #default="{ id, describedBy }">
                    <Input
                      :id="id"
                      v-model.number="service.latencyMs"
                      type="number"
                      min="0"
                      :aria-describedby="describedBy"
                    />
                  </template>
                </FieldRow>
                <FieldRow
                  label="Failure probability"
                  unit="%"
                  help="Chance that processing a request fails. Simulation only; not generated."
                >
                  <template #default="{ id, describedBy }">
                    <Input
                      :id="id"
                      v-model.number="service.failurePercent"
                      type="number"
                      min="0"
                      max="100"
                      :aria-describedby="describedBy"
                    />
                  </template>
                </FieldRow>
              </section>
              <section class="grid gap-1 border-t border-line pt-4">
                <h3 class="mb-1 text-base font-semibold text-text">
                  Resilience (outbound calls)
                </h3>
                <FieldRow label="Retry policy">
                  <template #default="{ id }">
                    <div class="flex justify-end">
                      <Switch
                        :id="id"
                        v-model="service.retry"
                      />
                    </div>
                  </template>
                </FieldRow>
                <template v-if="service.retry">
                  <FieldRow label="Max attempts">
                    <template #default="{ id }">
                      <NumberStepper
                        :id="id"
                        v-model="service.maxAttempts"
                        :min="1"
                        :max="10"
                      />
                    </template>
                  </FieldRow>
                  <FieldRow label="Backoff strategy">
                    <template #default="{ id }">
                      <Select v-model="service.backoff">
                        <SelectTrigger
                          :id="id"
                          class="w-full"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="exponential">
                            Exponential
                          </SelectItem>
                          <SelectItem value="fixed">
                            Fixed
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </template>
                  </FieldRow>
                  <FieldRow
                    label="Initial delay"
                    unit="ms"
                  >
                    <template #default="{ id }">
                      <Input
                        :id="id"
                        v-model.number="service.initialDelayMs"
                        type="number"
                        min="0"
                      />
                    </template>
                  </FieldRow>
                  <FieldRow
                    label="Max delay"
                    unit="ms"
                  >
                    <template #default="{ id }">
                      <Input
                        :id="id"
                        v-model.number="service.maxDelayMs"
                        type="number"
                        min="0"
                      />
                    </template>
                  </FieldRow>
                </template>
              </section>
            </TabsContent>
            <TabsContent
              v-for="tab in ['resilience', 'events', 'advanced']"
              :key="tab"
              :value="tab"
            >
              <StateMessage
                kind="empty"
                :icon="FileCode"
                title="Nothing here yet"
                description="This tab is not part of the shell preview."
              />
            </TabsContent>
          </Tabs>
        </SidePanel>
      </template>
    </PanelLayout>
  </div>
</template>
