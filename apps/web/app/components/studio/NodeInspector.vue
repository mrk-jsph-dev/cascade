<script setup lang="ts">
import type { CustomIcon, Node, NodeKind } from '@cascade/model'
import { ChevronRight, EyeOff, FolderOpen, Trash2 } from '@lucide/vue'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { renameNode, updateNode } from '~/studio/commands'
import { hideCards } from '~/studio/cards'
import { ADDABLE_KINDS, CUSTOM_ICONS, isDescribedKind, KIND_DEFINITION, KIND_LABEL } from '~/studio/kindCatalog'
import { changeNodeKind, previewKindChange } from '~/studio/kindChange'
import { isServiceLike, pagesShowing } from '~/studio/documentEdits'
import { isDefault } from '~/studio/defaultValues'
import { FIELD_HELP } from '~/studio/fieldHelp'
import { componentNameRule, envVar, slug, unique, optionalNumber, wholeNumber } from '~/studio/fieldRules'
import { NODE_KIND_INFO, nodeIcon } from '~/studio/nodeKinds'
import { applicationOf } from '~/studio/designCommands'
import { ORGANIZATION_LABEL } from '~/studio/designOptions'
import { describeDecision } from '~/studio/readiness'

/**
 * Settings of one component: what it is and its technology first, then its requirements, and
 * everything most designs never need under More details. Every edit is an undoable command.
 */
const props = defineProps<{ node: Node }>()
const emit = defineEmits<{ close: [], delete: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const info = computed(() => NODE_KIND_INFO[props.node.kind])
/** The sections this kind shows, from the kind catalog. */
const sections = computed(() => new Set(KIND_DEFINITION[props.node.kind].inspector))
const shownOn = computed(() => pagesShowing(doc.value, props.node.id))
const onThisPage = computed(() => shownOn.value.some(p => p.id === studio.pageId.value))

/** Every type that can be chosen, and the current one. */
const kindOptions = computed(() => [
  ...ADDABLE_KINDS.map(k => ({ value: k.kind, label: k.label })),
  ...(ADDABLE_KINDS.some(k => k.kind === props.node.kind) ? [] : [{ value: props.node.kind, label: KIND_LABEL[props.node.kind] }]),
])
/** A kind change waiting for confirmation, with what it would keep, convert and clear. */
const pendingKind = ref<NodeKind | null>(null)
const kindEffect = computed(() => (pendingKind.value ? previewKindChange(doc.value, props.node.id, pendingKind.value) : null))
const kindSummary = computed(() => {
  const effect = kindEffect.value
  if (!effect || !pendingKind.value) return []
  const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`
  const lines = [`Keeps its name, color, group and place on every page.`]
  if (!isDescribedKind(props.node.kind)) lines.push(`Its ${KIND_LABEL[props.node.kind].toLowerCase()} settings, such as operations and channels, are replaced by the defaults of ${KIND_DEFINITION[pendingKind.value].phrase}.`)
  if (effect.kept) lines.push(`${n(effect.kept, 'connection')} stay as they are.`)
  if (effect.converted) lines.push(`${n(effect.converted, 'connection')} change to the kind the new pair allows.`)
  if (effect.drafted) lines.push(`${n(effect.drafted, 'connection')} become drafts, because the new pair allows no kind. You can describe or remove them.`)
  if (effect.technologies) lines.push(`${n(effect.technologies, 'technology choice')} for the old type are cleared.`)
  if (effect.patterns) lines.push(`${n(effect.patterns, 'engineering pattern')} that do not apply are removed.`)
  if (effect.requirements) lines.push(`${n(effect.requirements, 'quality requirement')} are removed; this type has none.`)
  return lines
})
// The confirmation takes focus when it opens, so keyboard and screen-reader users land on it.
// Only its own Escape, Cancel and confirm return focus to the Type field: when the selection moves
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
  if (page && studio.execute(hideCards([{ kind: 'component', id: props.node.id }], page))) emit('close')
}
const disabled = computed(() => !studio.editable.value)
const hasSettings = computed(() => ['gateway', 'broker', 'database', 'cache', 'external'].includes(props.node.kind))
const atDefault = (path: string): boolean => isDefault(props.node, path)
function patchSpec(label: string, key: string, patch: Record<string, unknown>): void {
  studio.execute(updateNode(props.node.id, label, n => ({ ...n, spec: { ...n.spec, ...patch } }) as Node, `spec.${key}`))
}

const rateLimit = computed(() => (props.node.kind === 'gateway' ? props.node.spec.rateLimit : undefined))
const setRateLimit = (rate: string, burst: number) =>
  patchSpec('Change rate limit', 'rateLimit', { rateLimit: rate.trim() === '' ? undefined : { permitsPerSecond: Number(rate), burst } })

const nameRule = componentNameRule(() => doc.value.nodes.filter(n => n.id !== props.node.id).map(n => n.name))
const slugRule = unique(slug, () => doc.value.nodes.filter(n => n.id !== props.node.id).map(n => n.slug), 'component')

/** The open tab belongs to the page, so it survives a change of selection when the new component has it. */
const tab = defineModel<string>('tab', { default: 'general' })
watch([() => props.node.id, tab], () => {
  if (tab.value === 'requirements' && !sections.value.has('requirements')) tab.value = 'general'
}, { immediate: true })
watch(() => props.node.id, () => {
  pendingKind.value = null
})

const nodeScope = computed(() => ({ level: 'component' as const, targetId: props.node.id }))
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
</script>

<template>
  <SidePanel
    :title="props.node.name"
    :icon="nodeIcon(props.node)"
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
          Basics
        </TabsTrigger>
        <TabsTrigger
          v-if="sections.has('requirements')"
          value="requirements"
        >
          Requirements
        </TabsTrigger>
        <TabsTrigger value="more">
          More details
        </TabsTrigger>
      </TabsList>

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
        <InspectorSection title="What it is">
          <TextField
            data-component-name
            label="Name"
            :value="props.node.name"
            :validate="nameRule"
            :disabled="disabled"
            @commit="v => studio.execute(renameNode(props.node.id, v))"
          />
          <div ref="kindField">
            <SelectField
              label="Type"
              :value="props.node.kind"
              :options="kindOptions"
              :disabled="disabled"
              help="What this component is. Changing it keeps the name, color and place; the summary says what else changes before anything does."
              @commit="v => (pendingKind = v as NodeKind)"
            />
          </div>
          <div
            v-if="pendingKind"
            ref="kindConfirm"
            role="group"
            aria-label="Confirm type change"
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
            v-if="props.node.kind === 'trafficSource'"
            class="text-xs text-text-muted"
          >
            An earlier version of Cascade used traffic sources to run simulations, which it no longer does. You can delete it.
          </p>
        </InspectorSection>
        <InspectorSection
          v-if="sections.has('technology')"
          title="Technology"
          data-technology
        >
          <TechnologyTab :node="props.node" />
        </InspectorSection>
      </TabsContent>

      <TabsContent
        value="more"
        class="grid gap-4 pt-4"
      >
        <InspectorSection
          v-if="hasSettings"
          title="Settings"
        >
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
          <template v-if="props.node.kind === 'gateway'">
            <TextField
              label="Rate limit (requests per second)"
              :value="String(rateLimit?.permitsPerSecond ?? '')"
              placeholder="Not decided"
              :validate="optionalNumber(1, 100000)"
              :disabled="disabled"
              :help="FIELD_HELP['gateway.permitsPerSecond']"
              @commit="v => setRateLimit(v, rateLimit?.burst ?? 0)"
            />
            <TextField
              v-if="rateLimit"
              label="Burst (extra requests)"
              :value="String(rateLimit.burst)"
              :validate="wholeNumber(0, 100000)"
              :disabled="disabled"
              :help="FIELD_HELP['gateway.burst']"
              @commit="v => setRateLimit(String(rateLimit!.permitsPerSecond), Number(v))"
            />
          </template>
          <TextField
            v-if="props.node.kind === 'cache'"
            label="Keep entries for (seconds)"
            :value="props.node.spec.ttlMs === undefined ? '' : String(props.node.spec.ttlMs / 1000)"
            placeholder="Not decided"
            :validate="optionalNumber(1, 604800)"
            :disabled="disabled"
            :help="FIELD_HELP['spec.ttlMs']"
            @commit="v => patchSpec('Change entry lifetime', 'ttl', { ttlMs: v.trim() === '' ? undefined : Number(v) * 1000 })"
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
        </InspectorSection>

        <button
          v-if="hasStructure"
          ref="structureRow"
          type="button"
          class="flex w-full items-center gap-3 border-y border-line py-2.5 text-left hover:bg-elevated focus-visible:outline-2 focus-visible:outline-focus"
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
          v-if="isServiceLike(props.node)"
          title="Operations"
        >
          <OperationsEditor :node="props.node" />
        </InspectorSection>

        <InspectorSection title="Name in files">
          <TextField
            label="Slug"
            mono
            :value="props.node.slug"
            :validate="slugRule"
            :disabled="disabled"
            help="Names this component's resources in the example infrastructure files."
            @commit="v => studio.execute(updateNode(props.node.id, 'Change slug', n => ({ ...n, slug: v })))"
          />
        </InspectorSection>
        <InspectorSection title="Delete">
          <DisabledReason
            v-slot="{ describedBy }"
            :reason="disabled ? 'Editing is unavailable here.' : undefined"
          >
            <Button
              variant="danger"
              size="sm"
              :disabled="disabled"
              :aria-describedby="describedBy"
              @click="emit('delete')"
            >
              <Trash2 aria-hidden="true" /> Delete component
            </Button>
          </DisabledReason>
          <p class="text-xs text-text-muted">
            Also removes its connections and the steps that use them. Undo restores everything.
          </p>
        </InspectorSection>
      </TabsContent>
    </Tabs>
  </SidePanel>
</template>
