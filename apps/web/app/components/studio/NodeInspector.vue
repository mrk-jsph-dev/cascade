<script setup lang="ts">
import { reachableOperationIds, type CustomIcon, type Node, type NodeKind } from '@cascade/model'
import { Cable, ChevronRight, Cpu, EyeOff, FolderOpen, Shield, Trash2 } from '@lucide/vue'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { deleteElements, renameNode, setNodeColor, setTrafficTarget, updateNode } from '~/studio/commands'
import { hideFromPage } from '~/studio/pageCommands'
import { CUSTOM_ICONS, KIND_DEFINITION, KIND_DEFINITIONS, KIND_LABEL } from '~/studio/kindCatalog'
import { changeNodeKind, previewKindChange } from '~/studio/kindChange'
import { nodeColor } from '~/studio/projection'
import { isServiceLike, operationsOf, pagesShowing } from '~/studio/documentEdits'
import { isDefault } from '~/studio/defaultValues'
import { FIELD_HELP } from '~/studio/fieldHelp'
import { componentNameRule, envVar, slug, unique } from '~/studio/fieldRules'
import { DEFAULT_RATE_LIMIT } from '~/studio/nodeDefaults'
import { NODE_KIND_INFO, nodeIcon } from '~/studio/nodeKinds'
import { applicationOf } from '~/studio/designCommands'
import { sameScope } from '~/studio/designLabels'
import { ORGANIZATION_LABEL } from '~/studio/designOptions'
import { describeDecision } from '~/studio/readiness'

/**
 * Settings of one component, in tabs. Every edit is an undoable command. Settings most designs keep
 * at their defaults (capacity numbers, simulation parameters) sit in collapsed Advanced groups;
 * every field explains itself, and a value equal to the kind's default is labelled "Default".
 */
const props = defineProps<{ node: Node }>()
const emit = defineEmits<{ close: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const info = computed(() => NODE_KIND_INFO[props.node.kind])
/** The sections this kind shows, from the kind catalog. */
const sections = computed(() => new Set(KIND_DEFINITION[props.node.kind].inspector))
const defaultColor = computed(() => nodeColor({ ...props.node, color: undefined } as Node))
const shownOn = computed(() => pagesShowing(doc.value, props.node.id))
const onThisPage = computed(() => shownOn.value.some(p => p.id === studio.pageId.value))
const otherPages = computed(() => shownOn.value.filter(p => p.id !== studio.pageId.value))
const confirmDelete = ref(false)

/** Every kind, for Change kind; the current one is shown selected. */
const KIND_OPTIONS = KIND_DEFINITIONS.map(k => ({ value: k.kind, label: k.label }))
/** A kind change waiting for confirmation, with what it would keep, convert and clear. */
const pendingKind = ref<NodeKind | null>(null)
const kindEffect = computed(() => (pendingKind.value ? previewKindChange(doc.value, props.node.id, pendingKind.value) : null))
const kindSummary = computed(() => {
  const effect = kindEffect.value
  if (!effect || !pendingKind.value) return []
  const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`
  const lines = [`Keeps its name, color, group and place on every page.`]
  if (KIND_DEFINITION[props.node.kind].simulated) lines.push(`Its ${KIND_LABEL[props.node.kind].toLowerCase()} settings (such as capacity, operations and simulation values) are replaced by the defaults of ${KIND_DEFINITION[pendingKind.value].phrase}.`)
  if (effect.kept) lines.push(`${n(effect.kept, 'connection')} stay as they are.`)
  if (effect.converted) lines.push(`${n(effect.converted, 'connection')} change to the kind the new pair allows.`)
  if (effect.drafted) lines.push(`${n(effect.drafted, 'connection')} become drafts, because the new pair allows no kind. You can describe or remove them.`)
  if (effect.technologies) lines.push(`${n(effect.technologies, 'technology choice')} for the old kind are cleared.`)
  if (effect.patterns) lines.push(`${n(effect.patterns, 'engineering pattern')} that do not apply are removed.`)
  if (effect.requirements) lines.push(`${n(effect.requirements, 'quality requirement')} are removed; this kind has none.`)
  if (effect.faults) lines.push(`${n(effect.faults, 'simulation fault')} that no longer fit are removed from their scenarios.`)
  return lines
})
// The confirmation takes focus when it opens, so keyboard and screen-reader users land on it.
// Only its own Escape, Cancel and confirm return focus to the Kind field: when the selection moves
// to another component the confirmation just closes, and focus stays where the user put it.
const kindField = useTemplateRef<HTMLElement>('kindField')
const kindConfirm = useTemplateRef<HTMLElement>('kindConfirm')
watch(pendingKind, async (kind) => {
  if (!kind) return
  await nextTick()
  kindConfirm.value?.focus()
})
async function closeKindConfirm(): Promise<void> {
  pendingKind.value = null
  await nextTick()
  kindField.value?.querySelector<HTMLElement>('[role="combobox"]')?.focus()
}
function confirmKindChange(): void {
  const kind = pendingKind.value
  void closeKindConfirm()
  if (kind) studio.execute(changeNodeKind(props.node.id, kind))
}

function setCustom(label: string, patch: { label?: string, icon?: CustomIcon }): void {
  studio.execute(updateNode(props.node.id, label, (n) => {
    if (n.kind !== 'custom') return n
    const next = { ...n.spec, ...patch }
    const spec = next.label ? { label: next.label, icon: next.icon } : { icon: next.icon }
    return { ...n, spec }
  }, `spec.custom.${Object.keys(patch)[0]}`))
}

function removeFromPage(): void {
  const page = studio.pageId.value
  if (page && studio.execute(hideFromPage(page, [props.node.id]))) emit('close')
}
const disabled = computed(() => !studio.editable.value)
const hasOperations = computed(() => isServiceLike(props.node))
const atDefault = (path: string): boolean => isDefault(props.node, path)
const hasCapacity = computed(() => props.node.kind === 'service' || props.node.kind === 'worker' || props.node.kind === 'database'
  || (props.node.kind === 'gateway' && props.node.spec.rateLimit !== undefined))

function patchSpec(label: string, key: string, patch: Record<string, unknown>): void {
  studio.execute(updateNode(props.node.id, label, n => ({ ...n, spec: { ...n.spec, ...patch } }) as Node, `spec.${key}`))
}

function patchSim(label: string, key: string, patch: Record<string, unknown>): void {
  studio.execute(updateNode(props.node.id, label, n => ({ ...n, sim: { ...n.sim, ...patch } }) as Node, `sim.${key}`))
}

const nameRule = componentNameRule(() => doc.value.nodes.filter(n => n.id !== props.node.id).map(n => n.name))
const slugRule = unique(slug, () => doc.value.nodes.filter(n => n.id !== props.node.id).map(n => n.slug), 'component')

const NONE = '__none__'
const trafficTargets = computed(() => {
  if (props.node.kind !== 'trafficSource') return []
  const nodes = new Map(doc.value.nodes.map(n => [n.id, n]))
  const reachable = reachableOperationIds(props.node.id, doc.value.edges, nodes)
  return doc.value.nodes.flatMap(n => operationsOf(n)
    .filter(o => reachable.has(o.id) && o.trigger.type === 'http')
    .map(o => ({ value: o.id, label: `${n.name}.${o.name}` })))
})

const activeTraffic = computed(() => {
  const scenario = doc.value.simulation.scenarios.find(s => s.id === doc.value.simulation.activeScenarioId)
  return scenario?.traffic.filter(t => t.sourceNodeId === props.node.id) ?? []
})

/**
 * The open tab belongs to the page, so it survives a change of selection: the inspector follows
 * the selection and keeps the tab when the new component has it. Resilience and Operations exist
 * only for components with operations; any other component falls back to General.
 */
const tab = defineModel<string>('tab', { default: 'general' })
const OPERATION_TABS = new Set(['resilience', 'operations'])
watch([() => props.node.id, hasOperations, tab], () => {
  if (OPERATION_TABS.has(tab.value) && !hasOperations.value) tab.value = 'general'
  if (tab.value === 'technology' && !sections.value.has('technology')) tab.value = 'general'
  if (tab.value === 'requirements' && !sections.value.has('requirements')) tab.value = 'general'
}, { immediate: true })
watch(() => props.node.id, () => {
  confirmDelete.value = false
  pendingKind.value = null
})

const nodeScope = computed(() => ({ level: 'component' as const, targetId: props.node.id }))
const technologyCount = computed(() => {
  const items = doc.value.design.technologies.filter(t => sameScope(t.scope, nodeScope.value))
  const chosen = items.filter(t => t.choice !== undefined).length
  return items.length === 0 ? 'Not chosen yet' : `${chosen} chosen${items.length > chosen ? ` · ${items.length - chosen} open or delegated` : ''}`
})
const requirementCount = computed(() => {
  const count = doc.value.design.qualityRequirements.filter(r => sameScope(r.scope, nodeScope.value)).length
    + doc.value.design.patterns.filter(p => sameScope(p.scope, nodeScope.value)).length
  return count === 0 ? 'None yet' : `${count} configured`
})
const hasStructure = computed(() => props.node.kind === 'service' || props.node.kind === 'worker' || props.node.kind === 'gateway')
const application = computed(() => applicationOf(doc.value, props.node.id))
const structureSummary = computed(() => {
  const app = application.value
  if (!app) return 'Not decided yet'
  return app.organization ? ORGANIZATION_LABEL[app.organization] : describeDecision(app.organizationDecision)
})
const structureOpen = ref(false)
// WebKit does not focus a button on click, so the dialog cannot rely on the previously focused
// element and returns focus to the row explicitly.
const structureRow = useTemplateRef<HTMLButtonElement>('structureRow')

/** Deleting removes the component from the whole project, so it asks first when other pages show it. */
function remove(): void {
  if (otherPages.value.length > 0 && !confirmDelete.value) {
    confirmDelete.value = true
    return
  }
  confirmDelete.value = false
  if (studio.execute(deleteElements({ nodeIds: [props.node.id], edgeIds: [] }))) emit('close')
}
</script>

<template>
  <SidePanel
    :title="props.node.name"
    :icon="nodeIcon(props.node)"
    closable
    @close="emit('close')"
  >
    <template #badge>
      <Badge>{{ info.label }}</Badge>
    </template>
    <Tabs
      :key="props.node.id"
      v-model="tab"
    >
      <TabsList class="inspector-tabs">
        <TabsTrigger value="general">
          General
        </TabsTrigger>
        <TabsTrigger
          v-if="sections.has('technology')"
          value="technology"
        >
          Technology
        </TabsTrigger>
        <TabsTrigger
          v-if="sections.has('requirements')"
          value="requirements"
        >
          Requirements
        </TabsTrigger>
        <TabsTrigger
          v-if="hasOperations"
          value="resilience"
        >
          Resilience
        </TabsTrigger>
        <TabsTrigger
          v-if="hasOperations"
          value="operations"
        >
          Operations
        </TabsTrigger>
        <TabsTrigger value="advanced">
          Advanced
        </TabsTrigger>
      </TabsList>

      <TabsContent
        value="technology"
        class="pt-4"
      >
        <TechnologyTab :node="props.node" />
      </TabsContent>

      <TabsContent
        value="requirements"
        class="pt-4"
      >
        <RequirementsEditor
          :scope="nodeScope"
          :scope-label="props.node.name"
        />
      </TabsContent>

      <TabsContent
        value="general"
        class="grid gap-4 pt-4"
      >
        <InspectorSection title="General">
          <TextField
            data-component-name
            label="Name"
            :value="props.node.name"
            :validate="nameRule"
            :disabled="disabled"
            @commit="v => studio.execute(renameNode(props.node.id, v))"
          />
          <!-- Directly under the name, full width, so it reads as the component's own action. -->
          <div class="grid pt-1 pb-2">
            <DisabledReason
              v-slot="{ describedBy }"
              :reason="disabled ? 'Editing is unavailable here.' : undefined"
            >
              <Button
                variant="outline"
                class="w-full"
                :disabled="disabled"
                :aria-describedby="describedBy"
                aria-keyshortcuts="C"
                @click="studio.connectFrom.value = props.node.id"
              >
                <Cable aria-hidden="true" /> Connect to…
              </Button>
            </DisabledReason>
          </div>
          <div ref="kindField">
            <SelectField
              label="Kind"
              :value="props.node.kind"
              :options="KIND_OPTIONS"
              :disabled="disabled"
              help="What this component is. Changing it keeps the name, color and place; the summary says what else changes before anything does."
              @commit="v => (pendingKind = v as NodeKind)"
            />
          </div>
          <div
            v-if="pendingKind"
            ref="kindConfirm"
            role="group"
            aria-label="Confirm kind change"
            data-own-escape
            tabindex="-1"
            class="grid gap-2 rounded-md border border-control-border bg-elevated p-3 outline-none focus-visible:outline-2 focus-visible:outline-focus"
            @keydown.escape.stop.prevent="closeKindConfirm"
          >
            <p class="text-sm font-semibold text-text">
              Change {{ props.node.name }} to {{ KIND_DEFINITION[pendingKind].phrase }}?
            </p>
            <ul class="grid list-disc gap-1 pl-4 text-xs text-text">
              <li
                v-for="line in kindSummary"
                :key="line"
              >
                {{ line }}
              </li>
            </ul>
            <p class="text-xs text-text-muted">
              Undo restores everything.
            </p>
            <div class="flex gap-2">
              <Button
                size="sm"
                @click="confirmKindChange"
              >
                Change to {{ KIND_LABEL[pendingKind] }}
              </Button>
              <Button
                size="sm"
                variant="outline"
                @click="closeKindConfirm"
              >
                Cancel
              </Button>
            </div>
          </div>
          <template v-if="props.node.kind === 'custom'">
            <TextField
              label="What it is"
              :value="props.node.spec.label ?? ''"
              :disabled="disabled"
              placeholder="For example: Search index"
              help="Your words for this component; shown on its card and in the plan."
              @commit="v => setCustom('Change custom label', { label: v.trim() || undefined })"
            />
            <SelectField
              label="Icon"
              :value="props.node.spec.icon"
              :options="CUSTOM_ICONS"
              :is-default="props.node.spec.icon === 'box'"
              :disabled="disabled"
              help="Drawn on its card and in the diagrams; the label says what it is."
              @commit="v => setCustom('Change icon', { icon: v as CustomIcon })"
            />
          </template>
          <p
            v-if="!info.simulated"
            class="text-xs text-text-muted"
          >
            Described in the plan, not simulated. It connects to other components with "uses" relationships, which you can describe.
          </p>
          <ColorField
            label="Color"
            :value="props.node.color"
            :fallback="defaultColor"
            :disabled="disabled"
            help="For your own grouping or emphasis. The icon and kind still say what it is."
            @commit="v => studio.execute(setNodeColor(props.node.id, v))"
          />
          <template v-if="props.node.kind === 'trafficSource'">
            <SelectField
              label="Calls operation"
              :value="props.node.spec.operationId ?? NONE"
              :options="[{ value: NONE, label: 'Not set' }, ...trafficTargets]"
              :disabled="disabled"
              :help="trafficTargets.length === 0 ? 'Connect this source to a gateway or service with an HTTP operation.' : 'The operation every simulated request invokes.'"
              @commit="v => studio.execute(setTrafficTarget(props.node.id, v === NONE ? undefined : v))"
            />
            <p class="text-xs text-text-muted">
              {{ activeTraffic.length === 0
                ? 'The active scenario sends no traffic from this source.'
                : `The active scenario has ${activeTraffic.length} traffic profile${activeTraffic.length === 1 ? '' : 's'} for this source. Rates are set in Simulate.` }}
            </p>
          </template>
          <template v-if="props.node.kind === 'service' || props.node.kind === 'worker'">
            <NumberField
              label="Replicas"
              :value="props.node.spec.replicas"
              :min="1"
              :max="50"
              :disabled="disabled"
              :help="FIELD_HELP['spec.replicas']"
              :is-default="atDefault('spec.replicas')"
              @commit="v => patchSpec('Change replicas', 'replicas', { replicas: v })"
            />
          </template>
          <template v-if="props.node.kind === 'gateway'">
            <SwitchField
              label="Rate limit"
              :value="props.node.spec.rateLimit !== undefined"
              :disabled="disabled"
              :help="FIELD_HELP['gateway.rateLimit']"
              :is-default="props.node.spec.rateLimit === undefined"
              @commit="v => studio.execute(updateNode(props.node.id, v ? 'Enable rate limit' : 'Disable rate limit', n => (n.kind === 'gateway' ? { ...n, spec: v ? { rateLimit: { ...DEFAULT_RATE_LIMIT } } : {} } : n)))"
            />
          </template>
          <template v-if="props.node.kind === 'broker'">
            <SelectField
              label="Ordering"
              :value="props.node.spec.ordering"
              :options="[{ value: 'none', label: 'None' }, { value: 'per-key', label: 'Per message key' }]"
              :disabled="disabled"
              :help="FIELD_HELP['broker.ordering']"
              :is-default="atDefault('spec.ordering')"
              @commit="v => patchSpec('Change ordering', 'ordering', { ordering: v })"
            />
            <p class="text-xs text-text-muted">
              Delivery is at-least-once: consumers should deduplicate with an inbox.
            </p>
          </template>
          <template v-if="props.node.kind === 'database'">
            <SelectField
              label="Database"
              :value="props.node.spec.family"
              :options="[{ value: 'postgresql', label: 'PostgreSQL' }, { value: 'sqlserver', label: 'SQL Server' }]"
              :disabled="disabled"
              :help="FIELD_HELP['database.family']"
              :is-default="atDefault('spec.family')"
              @commit="v => patchSpec('Change database', 'family', { family: v })"
            />
          </template>
          <NumberField
            v-if="props.node.kind === 'cache'"
            label="Entry TTL"
            unit="s"
            :value="props.node.spec.ttlMs / 1000"
            :min="0.001"
            :max="604800"
            :step="0.001"
            :disabled="disabled"
            :help="FIELD_HELP['spec.ttlMs']"
            :is-default="atDefault('spec.ttlMs')"
            @commit="v => patchSpec('Change TTL', 'ttl', { ttlMs: Math.max(1, Math.round(v * 1000)) })"
          />
          <TextField
            v-if="props.node.kind === 'external'"
            label="Base URL variable"
            mono
            :value="props.node.spec.baseUrlEnvVar"
            :validate="envVar"
            :disabled="disabled"
            :help="FIELD_HELP['spec.baseUrlEnvVar']"
            @commit="v => patchSpec('Change base URL variable', 'env', { baseUrlEnvVar: v })"
          />
          <AdvancedGroup
            v-if="hasCapacity"
            id="capacity"
            title="Advanced: capacity"
          >
            <NumberField
              v-if="props.node.kind === 'service' || props.node.kind === 'worker'"
              label="Concurrency (per replica)"
              :value="props.node.spec.concurrency"
              :min="1"
              :max="1024"
              :disabled="disabled"
              :help="FIELD_HELP['spec.concurrency']"
              :is-default="atDefault('spec.concurrency')"
              @commit="v => patchSpec('Change concurrency', 'concurrency', { concurrency: v })"
            />
            <NumberField
              v-if="props.node.kind === 'service'"
              label="Queue capacity (per replica)"
              :value="props.node.spec.queueCapacity"
              :max="100000"
              :step="10"
              :disabled="disabled"
              :help="FIELD_HELP['spec.queueCapacity']"
              :is-default="atDefault('spec.queueCapacity')"
              @commit="v => patchSpec('Change queue capacity', 'queueCapacity', { queueCapacity: v })"
            />
            <NumberField
              v-if="props.node.kind === 'database'"
              label="Connection pool size"
              :value="props.node.spec.poolSize"
              :min="1"
              :max="1000"
              :disabled="disabled"
              :help="FIELD_HELP['spec.poolSize']"
              :is-default="atDefault('spec.poolSize')"
              @commit="v => patchSpec('Change pool size', 'poolSize', { poolSize: v })"
            />
            <template v-if="props.node.kind === 'gateway' && props.node.spec.rateLimit">
              <NumberField
                label="Permits per second"
                :value="props.node.spec.rateLimit.permitsPerSecond"
                :min="1"
                :max="100000"
                :step="10"
                :disabled="disabled"
                :help="FIELD_HELP['spec.rateLimit.permitsPerSecond']"
                :is-default="atDefault('spec.rateLimit.permitsPerSecond')"
                @commit="v => patchSpec('Change rate limit', 'rate', { rateLimit: { ...(props.node as Extract<Node, { kind: 'gateway' }>).spec.rateLimit!, permitsPerSecond: v } })"
              />
              <NumberField
                label="Burst"
                :value="props.node.spec.rateLimit.burst"
                :max="100000"
                :step="10"
                :disabled="disabled"
                :help="FIELD_HELP['spec.rateLimit.burst']"
                :is-default="atDefault('spec.rateLimit.burst')"
                @commit="v => patchSpec('Change burst', 'burst', { rateLimit: { ...(props.node as Extract<Node, { kind: 'gateway' }>).spec.rateLimit!, burst: v } })"
              />
            </template>
          </AdvancedGroup>
        </InspectorSection>

        <ul
          class="grid divide-y divide-line border-y border-line"
          aria-label="Design"
        >
          <li v-if="sections.has('technology')">
            <button
              type="button"
              class="flex w-full items-center gap-3 py-2.5 text-left hover:bg-elevated focus-visible:outline-2 focus-visible:outline-focus"
              @click="tab = 'technology'"
            >
              <Cpu
                class="size-5 shrink-0 text-mint"
                aria-hidden="true"
              />
              <span class="min-w-0 flex-1">
                <span class="block text-sm font-semibold text-text">Technology</span>
                <span class="block text-xs text-text-muted">{{ technologyCount }}</span>
              </span>
              <ChevronRight
                class="size-4 shrink-0 text-text-muted"
                aria-hidden="true"
              />
            </button>
          </li>
          <li v-if="hasStructure">
            <button
              ref="structureRow"
              type="button"
              class="flex w-full items-center gap-3 py-2.5 text-left hover:bg-elevated focus-visible:outline-2 focus-visible:outline-focus"
              aria-haspopup="dialog"
              @click="structureOpen = true"
            >
              <FolderOpen
                class="size-5 shrink-0 text-mint"
                aria-hidden="true"
              />
              <span class="min-w-0 flex-1">
                <span class="block text-sm font-semibold text-text">Project structure</span>
                <span class="block text-xs text-text-muted">{{ structureSummary }}</span>
              </span>
              <ChevronRight
                class="size-4 shrink-0 text-text-muted"
                aria-hidden="true"
              />
            </button>
          </li>
          <li v-if="sections.has('requirements')">
            <button
              type="button"
              class="flex w-full items-center gap-3 py-2.5 text-left hover:bg-elevated focus-visible:outline-2 focus-visible:outline-focus"
              @click="tab = 'requirements'"
            >
              <Shield
                class="size-5 shrink-0 text-mint"
                aria-hidden="true"
              />
              <span class="min-w-0 flex-1">
                <span class="block text-sm font-semibold text-text">Non-functional requirements</span>
                <span class="block text-xs text-text-muted">{{ requirementCount }}</span>
              </span>
              <ChevronRight
                class="size-4 shrink-0 text-text-muted"
                aria-hidden="true"
              />
            </button>
          </li>
        </ul>
        <ProjectStructureDialog
          v-if="hasStructure"
          v-model:open="structureOpen"
          :node="props.node"
          @restore-focus="structureRow?.focus()"
        />

        <InspectorSection
          v-if="props.node.kind === 'broker'"
          title="Channels"
        >
          <ChannelsEditor :node="props.node" />
        </InspectorSection>

        <InspectorSection title="Pages">
          <p
            v-if="shownOn.length === 0"
            class="text-xs text-text-muted"
          >
            Not on any page. It is still part of the project, the review and the plan.
          </p>
          <ul
            v-else
            class="flex flex-wrap gap-1.5"
            aria-label="Pages showing this component"
          >
            <li
              v-for="page in shownOn"
              :key="page.id"
            >
              <Button
                variant="outline"
                size="xs"
                :aria-current="page.id === studio.pageId.value ? 'page' : undefined"
                :class="page.id === studio.pageId.value ? 'border-mint text-text' : ''"
                @click="studio.showPage(page.id)"
              >
                {{ page.name }}
              </Button>
            </li>
          </ul>
          <DisabledReason
            v-if="onThisPage"
            v-slot="{ describedBy }"
            :reason="disabled ? 'Editing is unavailable here.' : undefined"
          >
            <Button
              variant="outline"
              size="sm"
              class="justify-self-start"
              :disabled="disabled"
              :aria-describedby="describedBy"
              @click="removeFromPage"
            >
              <EyeOff aria-hidden="true" /> Remove from this page
            </Button>
          </DisabledReason>
          <p
            v-if="onThisPage"
            class="text-xs text-text-muted"
          >
            Only hides it here. It stays in the project and on its other pages.
          </p>
        </InspectorSection>

        <InspectorSection
          v-if="sections.has('simulation') && props.node.kind !== 'trafficSource'"
          title="Simulation"
        >
          <p class="text-xs text-text-muted">
            How this component behaves in the simulation. These values are simulation inputs, not technology decisions.
          </p>
          <AdvancedGroup
            id="simulation"
            title="Advanced: simulation parameters"
          >
            <template v-if="props.node.kind === 'service' || props.node.kind === 'worker'">
              <DistributionField
                label="Processing time"
                :value="props.node.sim.processingTime"
                :help="FIELD_HELP['sim.processingTime']"
                :is-default="atDefault('sim.processingTime')"
                :disabled="disabled"
                @commit="v => patchSim('Change processing time', 'processing', { processingTime: v })"
              />
              <PercentField
                label="Failure probability"
                :value="props.node.sim.errorProbability"
                :help="FIELD_HELP['sim.errorProbability']"
                :is-default="atDefault('sim.errorProbability')"
                :disabled="disabled"
                @commit="v => patchSim('Change failure probability', 'error', { errorProbability: v })"
              />
            </template>
            <DistributionField
              v-if="props.node.kind === 'gateway'"
              label="Latency"
              :value="props.node.sim.latency"
              :help="FIELD_HELP['sim.latency']"
              :is-default="atDefault('sim.latency')"
              :disabled="disabled"
              @commit="v => patchSim('Change latency', 'latency', { latency: v })"
            />
            <DistributionField
              v-if="props.node.kind === 'broker'"
              label="Delivery latency"
              :value="props.node.sim.deliveryLatency"
              :help="FIELD_HELP['sim.deliveryLatency']"
              :is-default="atDefault('sim.deliveryLatency')"
              :disabled="disabled"
              @commit="v => patchSim('Change delivery latency', 'delivery', { deliveryLatency: v })"
            />
            <template v-if="props.node.kind === 'database'">
              <DistributionField
                label="Read latency"
                :value="props.node.sim.readLatency"
                :help="FIELD_HELP['sim.readLatency']"
                :is-default="atDefault('sim.readLatency')"
                :disabled="disabled"
                @commit="v => patchSim('Change read latency', 'read', { readLatency: v })"
              />
              <DistributionField
                label="Write latency"
                :value="props.node.sim.writeLatency"
                :help="FIELD_HELP['sim.writeLatency']"
                :is-default="atDefault('sim.writeLatency')"
                :disabled="disabled"
                @commit="v => patchSim('Change write latency', 'write', { writeLatency: v })"
              />
            </template>
            <template v-if="props.node.kind === 'cache'">
              <DistributionField
                label="Latency"
                :value="props.node.sim.latency"
                :help="FIELD_HELP['sim.latency']"
                :is-default="atDefault('sim.latency')"
                :disabled="disabled"
                @commit="v => patchSim('Change latency', 'latency', { latency: v })"
              />
              <PercentField
                label="Hit probability"
                :value="props.node.sim.hitProbability"
                :help="FIELD_HELP['sim.hitProbability']"
                :is-default="atDefault('sim.hitProbability')"
                :disabled="disabled"
                @commit="v => patchSim('Change hit probability', 'hit', { hitProbability: v })"
              />
            </template>
            <template v-if="props.node.kind === 'external'">
              <DistributionField
                label="Latency"
                :value="props.node.sim.latency"
                :help="FIELD_HELP['sim.latency']"
                :is-default="atDefault('sim.latency')"
                :disabled="disabled"
                @commit="v => patchSim('Change latency', 'latency', { latency: v })"
              />
              <PercentField
                label="Failure probability"
                :value="props.node.sim.errorProbability"
                :help="FIELD_HELP['sim.errorProbability']"
                :is-default="atDefault('sim.errorProbability')"
                :disabled="disabled"
                @commit="v => patchSim('Change failure probability', 'error', { errorProbability: v })"
              />
            </template>
          </AdvancedGroup>
        </InspectorSection>
      </TabsContent>

      <TabsContent
        v-if="isServiceLike(props.node)"
        value="resilience"
        class="pt-4"
      >
        <ResilienceEditor :node="props.node" />
      </TabsContent>

      <TabsContent
        v-if="isServiceLike(props.node)"
        value="operations"
        class="pt-4"
      >
        <OperationsEditor :node="props.node" />
      </TabsContent>

      <TabsContent
        value="advanced"
        class="grid gap-4 pt-4"
      >
        <InspectorSection title="Identity">
          <TextField
            label="Slug"
            mono
            :value="props.node.slug"
            :validate="slugRule"
            :disabled="disabled"
            help="Names this component in the plan package and in reference resource names."
            @commit="v => studio.execute(updateNode(props.node.id, 'Change slug', n => ({ ...n, slug: v })))"
          />
          <FieldRow label="Id">
            <template #default="{ id }">
              <output
                :id="id"
                class="block truncate font-mono text-xs text-text-muted"
              >{{ props.node.id }}</output>
            </template>
          </FieldRow>
        </InspectorSection>
        <InspectorSection title="Danger zone">
          <DisabledReason
            v-slot="{ describedBy }"
            :reason="disabled ? 'Editing is unavailable here.' : undefined"
          >
            <Button
              variant="destructive"
              size="sm"
              :disabled="disabled"
              :aria-describedby="describedBy"
              @click="remove"
            >
              <Trash2 aria-hidden="true" /> Delete component
            </Button>
          </DisabledReason>
          <p
            v-if="confirmDelete"
            role="alert"
            class="text-xs text-text"
          >
            It also shows on {{ otherPages.map(p => p.name).join(', ') }}. Deleting removes it from every page and the plan. Press Delete component again to confirm, or use Remove from this page on the General tab.
          </p>
          <p class="text-xs text-text-muted">
            Also removes its connections and the steps that use them. Undo restores everything.
          </p>
        </InspectorSection>
      </TabsContent>
    </Tabs>
  </SidePanel>
</template>
