<script setup lang="ts">
// Development-only page (excluded from production builds) showing every design-system component
// and state in one place. The accessibility suite scans this page, so each component appears with
// its real semantics, not as a static picture.
import { Activity, Gauge, Play, Plus, Trash2, Undo2 } from '@lucide/vue'
import { ref } from 'vue'
import { toast } from 'vue-sonner'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Kbd } from '~/components/ui/kbd'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import { Switch } from '~/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import { type MotionSetting, useMotionPreference } from '~/composables/useMotionPreference'
import { useShortcut } from '~/composables/useShortcuts'
import type { GenerateIssue } from '~/components/generate/GenerateIssueList.vue'

const SAMPLE_ISSUES: GenerateIssue[] = [
  {
    key: 'combination',
    code: 'CAS-E306',
    severity: 'error',
    message: 'Order Service combines Minimal APIs, EF Core, Data annotations and Serilog, which no tested profile covers.',
    subject: 'Order Service',
    fix: { label: 'Apply Recommended', command: 'applyProfile', arguments: { profileId: 'recommended', scope: 'global' } },
  },
  {
    key: 'patch',
    code: 'CAS-W303',
    severity: 'warning',
    message: 'Npgsql 10.0.3 (globally) is an untested patch of a tested release.',
    subject: 'Npgsql',
    fix: { label: 'Use 10.0.4', command: 'removePackagePin', arguments: { scope: 'global', packageId: 'Npgsql' } },
    fixDisabledReason: 'This project is open in another tab; change settings there.',
  },
  {
    key: 'tested',
    code: 'CAS-I301',
    severity: 'info',
    message: 'Dapper 2.1.66 (globally) is tested; 2.1.100 is recommended.',
    subject: 'Dapper',
  },
]

const swatches = [
  ['canvas', 'bg-canvas'], ['panel', 'bg-panel'], ['elevated', 'bg-elevated'], ['line', 'bg-line'],
  ['control-border', 'bg-control-border'], ['text', 'bg-text'], ['text-muted', 'bg-text-muted'], ['mint', 'bg-mint'],
  ['storage', 'bg-storage'], ['messaging', 'bg-messaging'], ['failure', 'bg-failure'], ['recovery', 'bg-recovery'], ['healthy', 'bg-healthy'],
] as const

const stepper = ref(2)
const enabled = ref(true)
const choice = ref('exponential')
const text = ref('Order Service')
const confirmOpen = ref(false)
const typedConfirmOpen = ref(false)
const undoCount = ref(0)

const { setting: motion, reduced } = useMotionPreference()
const motionOptions: Array<{ value: MotionSetting, label: string }> = [
  { value: 'system', label: 'Follow system' },
  { value: 'reduced', label: 'Reduce motion' },
  { value: 'full', label: 'Full motion' },
]

useShortcut({
  id: 'kitchen-sink.undo',
  keys: 'mod+z',
  description: 'Undo (gallery demo counter)',
  group: 'Gallery',
  handler: () => {
    undoCount.value++
  },
})
</script>

<template>
  <main
    id="main"
    class="mx-auto grid max-w-6xl gap-12 px-8 py-10"
  >
    <header class="flex items-center justify-between">
      <CascadeLogo />
      <p class="text-xs text-text-muted">
        Design system gallery · press <Kbd>?</Kbd> for shortcuts
      </p>
    </header>

    <section aria-labelledby="colors">
      <h2
        id="colors"
        class="mb-4 text-lg font-semibold"
      >
        Color tokens
      </h2>
      <ul class="grid grid-cols-4 gap-3 md:grid-cols-7">
        <li
          v-for="[name, cls] in swatches"
          :key="name"
          class="grid gap-1.5"
        >
          <span
            class="h-12 rounded-md border border-line-strong"
            :class="cls"
            aria-hidden="true"
          />
          <span class="font-mono text-2xs text-text-muted">{{ name }}</span>
        </li>
      </ul>
    </section>

    <section aria-labelledby="buttons">
      <h2
        id="buttons"
        class="mb-4 text-lg font-semibold"
      >
        Buttons
      </h2>
      <div class="flex flex-wrap items-center gap-3">
        <Button>Primary</Button>
        <Button variant="accent-outline">
          Accent outline
        </Button>
        <Button variant="outline">
          Outline
        </Button>
        <Button variant="secondary">
          Secondary
        </Button>
        <Button variant="ghost">
          Ghost
        </Button>
        <Button variant="destructive">
          <Trash2 aria-hidden="true" /> Delete
        </Button>
        <Button size="lg">
          <Play aria-hidden="true" /> Run simulation
        </Button>
        <IconButton
          label="Add component"
          :icon="Plus"
          variant="outline"
        />
        <IconButton
          label="Undo"
          :icon="Undo2"
          shortcut="mod+z"
          variant="outline"
          @click="undoCount++"
        />
        <span class="text-xs text-text-muted">Undo pressed {{ undoCount }}×</span>
        <DisabledReason reason="Generation requires a valid architecture.">
          <template #default="{ describedBy }">
            <Button
              disabled
              :aria-describedby="describedBy"
            >
              Generate scaffold
            </Button>
          </template>
        </DisabledReason>
      </div>
    </section>

    <section aria-labelledby="controls">
      <h2
        id="controls"
        class="mb-4 text-lg font-semibold"
      >
        Form controls
      </h2>
      <div class="grid max-w-xl gap-1 rounded-lg border border-line bg-panel p-5">
        <FieldRow label="Service name">
          <template #default="{ id }">
            <Input
              :id="id"
              v-model="text"
            />
          </template>
        </FieldRow>
        <FieldRow
          label="Replicas"
          help="Number of identical instances behind the load balancer."
        >
          <template #default="{ id, describedBy }">
            <NumberStepper
              :id="id"
              v-model="stepper"
              :min="1"
              :max="20"
              :aria-describedby="describedBy"
            />
          </template>
        </FieldRow>
        <FieldRow label="Backoff strategy">
          <template #default="{ id }">
            <Select v-model="choice">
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
        <FieldRow label="Retry policy">
          <template #default="{ id }">
            <div class="flex justify-end">
              <Switch
                :id="id"
                v-model="enabled"
              />
            </div>
          </template>
        </FieldRow>
        <FieldRow
          label="Timeout"
          unit="ms"
        >
          <template #default="{ id }">
            <Input
              :id="id"
              type="number"
              model-value="2000"
            />
          </template>
        </FieldRow>
      </div>
    </section>

    <section aria-labelledby="status">
      <h2
        id="status"
        class="mb-4 text-lg font-semibold"
      >
        Badges and status
      </h2>
      <div class="flex flex-wrap items-center gap-4">
        <Badge>Service</Badge>
        <Badge variant="solid">
          Ready
        </Badge>
        <Badge variant="secondary">
          Roadmap
        </Badge>
        <Badge variant="outline">
          Draft
        </Badge>
        <Badge variant="destructive">
          Blocked
        </Badge>
        <StatusBadge status="healthy" />
        <StatusBadge status="degraded" />
        <StatusBadge status="failed" />
        <StatusBadge status="recovering" />
        <StatusBadge
          status="info"
          label="2 queues"
        />
        <SaveStatus
          state="saved"
          :saved-at="new Date()"
        />
        <SaveStatus state="saving" />
        <SaveStatus state="unsaved" />
        <SaveStatus state="error" />
      </div>
    </section>

    <section aria-labelledby="generation-checks">
      <h2
        id="generation-checks"
        class="mb-4 text-lg font-semibold"
      >
        Generation checks
      </h2>
      <div class="grid gap-6 md:grid-cols-2">
        <GenerateIssueList
          :issues="[]"
          empty-text="Ready to generate."
        />
        <GenerateIssueList
          :issues="SAMPLE_ISSUES"
          empty-text="Ready to generate."
          @fix="toast.success(`Applied: ${$event.fix?.label}`)"
        />
      </div>
    </section>

    <section aria-labelledby="metrics">
      <h2
        id="metrics"
        class="mb-4 text-lg font-semibold"
      >
        Metric cards
      </h2>
      <div class="grid gap-4 md:grid-cols-3">
        <MetricCard
          title="Throughput"
          :icon="Activity"
          value="100.0"
          unit="req/s"
          :delta-percent="0"
        />
        <MetricCard
          title="Latency p95"
          :icon="Gauge"
          value="420"
          unit="ms"
          :delta-percent="-67.2"
          :higher-is-better="false"
        />
        <MetricCard
          title="Error rate"
          value="6.50"
          unit="%"
          :delta-percent="12.4"
          :higher-is-better="false"
        />
      </div>
    </section>

    <section aria-labelledby="states">
      <h2
        id="states"
        class="mb-4 text-lg font-semibold"
      >
        Empty, loading, error and unsupported states
      </h2>
      <div class="grid gap-4 md:grid-cols-2">
        <div class="rounded-lg border border-line bg-panel">
          <StateMessage
            kind="empty"
            title="No projects yet"
            description="Create a project or start from a template."
          >
            <template #actions>
              <Button size="sm">
                New project
              </Button>
            </template>
          </StateMessage>
        </div>
        <div class="rounded-lg border border-line bg-panel">
          <StateMessage
            kind="loading"
            title="Starting engine…"
          />
        </div>
        <div class="rounded-lg border border-line bg-panel">
          <StateMessage
            kind="error"
            title="Import failed"
            description="The file is not a valid Cascade project (schema version 9 is newer than this app)."
          >
            <template #actions>
              <Button
                size="sm"
                variant="outline"
              >
                Choose another file
              </Button>
            </template>
          </StateMessage>
        </div>
        <div class="rounded-lg border border-line bg-panel">
          <StateMessage
            kind="unsupported"
            title="Editing needs a larger screen"
            description="Open this project on a screen at least 1024 px wide to edit it."
          />
        </div>
      </div>
    </section>

    <section aria-labelledby="navigation">
      <h2
        id="navigation"
        class="mb-4 text-lg font-semibold"
      >
        Tabs and sections
      </h2>
      <div class="grid max-w-xl gap-6 rounded-lg border border-line bg-panel p-5">
        <Tabs default-value="configuration">
          <TabsList>
            <TabsTrigger value="configuration">
              Configuration
            </TabsTrigger>
            <TabsTrigger value="resilience">
              Resilience
            </TabsTrigger>
            <TabsTrigger
              value="advanced"
              disabled
            >
              Advanced
            </TabsTrigger>
          </TabsList>
          <TabsContent
            value="configuration"
            class="pt-3 text-xs text-text-muted"
          >
            Configuration content.
          </TabsContent>
          <TabsContent
            value="resilience"
            class="pt-3 text-xs text-text-muted"
          >
            Resilience content.
          </TabsContent>
        </Tabs>
        <CollapsibleSection title="Compute">
          <ComponentTile
            title="Service"
            description="Business service (API or worker)"
            :icon="Activity"
            tone="compute"
          />
        </CollapsibleSection>
      </div>
    </section>

    <section aria-labelledby="overlays">
      <h2
        id="overlays"
        class="mb-4 text-lg font-semibold"
      >
        Dialogs and notifications
      </h2>
      <div class="flex flex-wrap gap-3">
        <Button
          variant="outline"
          @click="confirmOpen = true"
        >
          Open confirmation
        </Button>
        <Button
          variant="destructive"
          @click="typedConfirmOpen = true"
        >
          Delete project…
        </Button>
        <Button
          variant="outline"
          @click="toast.success('Project exported', { description: 'ecommerce-platform.cascade.json' })"
        >
          Show toast
        </Button>
      </div>
      <ConfirmDialog
        v-model:open="confirmOpen"
        title="Discard unsaved changes?"
        description="Changes made since the last autosave will be lost."
        confirm-label="Discard"
        @confirm="toast('Changes discarded')"
      />
      <ConfirmDialog
        v-model:open="typedConfirmOpen"
        title="Delete project"
        description="This permanently deletes the project and its saved runs from this browser."
        confirm-label="Delete project"
        confirm-text="E-commerce Platform"
        destructive
        @confirm="toast('Project deleted (demo)')"
      />
    </section>

    <section aria-labelledby="motion">
      <h2
        id="motion"
        class="mb-4 text-lg font-semibold"
      >
        Motion
      </h2>
      <fieldset class="flex flex-wrap items-center gap-4 text-sm">
        <legend class="sr-only">
          Animation preference
        </legend>
        <label
          v-for="option in motionOptions"
          :key="option.value"
          class="flex items-center gap-2"
        >
          <input
            v-model="motion"
            type="radio"
            name="motion"
            :value="option.value"
            class="accent-mint"
          >
          {{ option.label }}
        </label>
        <span class="text-xs text-text-muted">Effective: {{ reduced ? 'reduced' : 'full' }}</span>
      </fieldset>
    </section>
  </main>
</template>
