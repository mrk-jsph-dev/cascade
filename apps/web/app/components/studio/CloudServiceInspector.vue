<script setup lang="ts">
import type { CloudService, HostingScaling } from '@cascade/model'
import { ArrowRight, Check, Cloud, EyeOff, Plus, Trash2 } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { Button } from '~/components/ui/button'
import { Label } from '~/components/ui/label'
import { useCloudDesign } from '~/composables/useCloudDesign'
import {
  chooseService, confirmServices, connectServices, existingConnection, renameService, setServiceComponents, setServiceEnvironment, setServiceIngress, setServiceNotes,
  setServiceScaling,
} from '~/studio/cloudCommands'
import { hideCards } from '~/studio/cards'
import { hostOf, isContainerService, serviceCloud, serviceEntry, serviceLabel, serviceName, searchServices } from '~/studio/cloudServices'
import { languageOf } from '~/studio/componentLanguage'
import { INGRESS_LABEL } from '~/studio/deliveryLabels'
import { description as descriptionRule, displayName } from '~/studio/fieldRules'
import { hostableNodes, hostingOptions } from '~/studio/hosting'

/**
 * Everything about one cloud service. Copies and access apply to services that run containers.
 * Each change is one step to undo; the environments only list what differs from the others.
 */
const props = defineProps<{ service: CloudService }>()
const emit = defineEmits<{ close: [], delete: [], overview: [] }>()
const { studio, doc, delivery, catalog, cloud, editReason, catalogReason } = useCloudDesign()
const disabled = computed(() => !!editReason.value)
const id = computed(() => props.service.id)

const name = computed(() => serviceName(doc.value, props.service, catalog.value))
const optionalName = (text: string) => (text === '' ? null : displayName(text))

// ---- Which service it is

const OTHER = 'other'
const PROPOSED = 'proposed'
/** Other was picked and its name is still to be typed. */
const naming = ref(false)
watch(() => props.service, () => {
  naming.value = false
})
const nodes = computed(() => doc.value.nodes.filter(n => props.service.nodeIds.includes(n.id)))

/** The services that suit the components it runs come first, then the rest of the cloud's list. */
const choices = computed(() => {
  const listed = new Map<string, string>()
  for (const node of nodes.value) {
    for (const option of hostingOptions(node, cloud.value, catalog.value ? languageOf(node, doc.value, catalog.value) : undefined)) listed.set(option.mappingId, option.label)
  }
  for (const entry of searchServices(cloud.value, '')) listed.set(entry.id, entry.label)
  return listed
})
const choice = computed(() => {
  if (naming.value) return OTHER
  const { decision, mappingId, customService } = props.service
  if (decision.status === 'proposed') return PROPOSED
  return customService === undefined ? mappingId ?? decision.status : OTHER
})
const entry = computed(() => serviceEntry(catalog.value, props.service.mappingId))
const serviceOptions = computed(() => {
  const { mappingId, decision } = props.service
  const current = mappingId !== undefined && decision.status !== 'proposed' && !choices.value.has(mappingId) ? mappingId : undefined
  const owner = serviceCloud(catalog.value, current)
  const label = serviceLabel(props.service, catalog.value)
  // A variant this cloud has for the component, but not for the language it is written in.
  const otherLanguage = current !== undefined && nodes.value.some(n => hostingOptions(n, cloud.value).some(o => o.mappingId === current))
  const suffix = owner && owner.id !== cloud.value?.id
    ? ` (${owner.label})`
    : otherLanguage ? ' (for another language)' : catalog.value && !entry.value ? ' (not in the catalog)' : ''
  return [
    ...(decision.status === 'proposed' ? [{ value: PROPOSED, label: `Proposed: ${label} (not confirmed)` }] : []),
    ...(current ? [{ value: current, label: `${label}${suffix}` }] : []),
    ...[...choices.value].map(([value, text]) => ({ value, label: text })),
    { value: OTHER, label: 'Other, in your own words' },
    { value: 'unresolved', label: 'Not decided yet' },
    { value: 'delegated', label: 'Leave to the coding agent' },
  ]
})
function choose(value: string): void {
  if (value === PROPOSED) return
  if (value === OTHER) {
    naming.value = true
    return
  }
  naming.value = false
  studio.execute(chooseService(id.value, value === 'unresolved' || value === 'delegated' ? { open: value } : { mappingId: value }, catalog.value))
}

// ---- Components

const hostable = computed(() => hostableNodes(doc.value))
function hostNote(nodeId: string): string | undefined {
  const host = hostOf(doc.value, nodeId)
  return host && host.id !== id.value ? `Now on ${serviceLabel(host, catalog.value) ?? serviceName(doc.value, host, catalog.value)}` : undefined
}
function toggleNode(nodeId: string, on: boolean): void {
  studio.execute(setServiceComponents(id.value, on ? [...props.service.nodeIds, nodeId] : props.service.nodeIds.filter(n => n !== nodeId), catalog.value))
}

// ---- Copies and access

const container = computed(() => isContainerService(props.service.mappingId, catalog.value))
const DEFAULT_SCALING: HostingScaling = { minReplicas: 1, maxReplicas: 3 }
const MAX_COPIES = 1000
/** A changed bound moves the other one along, so the range always holds. */
function withBound(scaling: HostingScaling, bound: 'minReplicas' | 'maxReplicas', value: number): HostingScaling {
  return bound === 'minReplicas'
    ? { minReplicas: value, maxReplicas: Math.max(value, scaling.maxReplicas, 1) }
    : { minReplicas: Math.min(value, scaling.minReplicas), maxReplicas: value }
}
const NO_ACCESS = 'open'
const accessOptions = [{ value: NO_ACCESS, label: 'Not recorded' }, ...Object.entries(INGRESS_LABEL).map(([value, label]) => ({ value, label }))]

// ---- Environments

const environments = computed(() => delivery.value.environments.map(environment => ({
  environment,
  own: props.service.environments.find(e => e.environmentId === environment.id) ?? { environmentId: environment.id, used: true },
})))
type Own = (typeof environments.value)[number]['own']
const changeOwn = (own: Own, change: Partial<Own>) => studio.execute(setServiceEnvironment(id.value, own.environmentId, { ...own, ...change }))

// ---- Connections

const connections = computed(() => delivery.value.connections.filter(c => c.from === id.value || c.to === id.value).map((c) => {
  const out = c.from === id.value
  const other = delivery.value.services.find(s => s.id === (out ? c.to : c.from))
  return { id: c.id, text: `${out ? 'To' : 'From'} ${other ? serviceName(doc.value, other, catalog.value) : ''}${c.label ? ` · ${c.label}` : ''}` }
}))
const connectTo = ref<string>()
const connectOptions = computed(() => delivery.value.services
  .filter(s => s.id !== id.value && !existingConnection(doc.value, id.value, s.id))
  .map(s => ({ value: s.id, label: serviceName(doc.value, s, catalog.value) })))
watch(connectOptions, (options) => {
  if (!options.some(o => o.value === connectTo.value)) connectTo.value = undefined
})
const connectReason = computed(() => editReason.value ?? (connectOptions.value.length === 0 ? 'There is no other service to connect to.' : connectTo.value ? undefined : 'Choose a service first.'))
function connect(): void {
  if (connectReason.value || !connectTo.value) return
  studio.execute(connectServices(id.value, connectTo.value).command)
}

// ---- Notes

const notes = ref(props.service.notes ?? '')
const notesError = ref<string | null>(null)
watch(() => props.service.notes, (value) => {
  notes.value = value ?? ''
})
function commitNotes(): void {
  notesError.value = descriptionRule(notes.value)
  if (!notesError.value && notes.value.trim() !== (props.service.notes ?? '')) studio.execute(setServiceNotes(id.value, notes.value))
}

function hide(): void {
  const page = studio.pageId.value
  if (page && studio.execute(hideCards([{ kind: 'service', id: id.value }], page))) emit('close')
}
</script>

<template>
  <SidePanel
    :title="name"
    :icon="Cloud"
  >
    <div class="grid gap-5 pt-1">
      <InspectorSection title="Service">
        <TextField
          data-service-name
          label="Name"
          :value="props.service.name ?? ''"
          :placeholder="name"
          :validate="optionalName"
          :disabled="disabled"
          help="Optional. Without a name, the card shows the components it runs, or the service."
          @commit="v => studio.execute(renameService(id, v))"
        />
        <SelectField
          data-service-choice
          label="Service"
          :value="choice"
          :options="serviceOptions"
          :disabled="disabled"
          @commit="choose"
        />
        <TextField
          v-if="choice === OTHER"
          data-custom-service
          label="Other service"
          :value="props.service.customService ?? ''"
          :validate="displayName"
          :disabled="disabled"
          placeholder="e.g. Cloudflare DNS"
          help="In your own words. The plan marks it as your choice, not checked against the catalog."
          @commit="v => studio.execute(chooseService(id, { customService: v }, catalog))"
        />
        <Button
          v-if="props.service.decision.status === 'proposed'"
          variant="outline"
          size="sm"
          class="w-fit"
          :disabled="disabled"
          @click="studio.execute(confirmServices([id]))"
        >
          <Check aria-hidden="true" /> Confirm this suggestion
        </Button>
        <p
          v-if="entry"
          class="text-xs text-text-muted"
        >
          {{ entry.note }} <a
            :href="entry.source"
            target="_blank"
            rel="noopener noreferrer"
            class="underline underline-offset-2"
          >Source, checked {{ entry.verifiedOn }}</a>
        </p>
        <p
          v-else-if="catalogReason"
          class="text-xs text-text-muted"
        >
          {{ catalogReason }}
        </p>
      </InspectorSection>

      <InspectorSection
        v-if="hostable.length > 0"
        title="Runs these components"
      >
        <p
          v-if="hostable.some(n => hostNote(n.id))"
          class="text-xs text-text-muted"
        >
          A component runs on one service. Choosing it here moves it.
        </p>
        <ul class="grid gap-1">
          <li
            v-for="node in hostable"
            :key="node.id"
          >
            <label class="flex min-h-8 min-w-0 items-center gap-2 text-sm text-text">
              <input
                type="checkbox"
                class="size-4 shrink-0 rounded border-control-border accent-mint"
                :checked="props.service.nodeIds.includes(node.id)"
                :disabled="disabled"
                @change="toggleNode(node.id, ($event.target as HTMLInputElement).checked)"
              >
              <span class="min-w-0 [overflow-wrap:anywhere]">{{ node.name }}<span
                v-if="hostNote(node.id)"
                class="block text-xs text-text-muted"
              >{{ hostNote(node.id) }}</span></span>
            </label>
          </li>
        </ul>
      </InspectorSection>

      <InspectorSection
        v-if="container"
        title="Copies and access"
      >
        <SelectField
          label="Access"
          :value="props.service.ingress ?? NO_ACCESS"
          :options="accessOptions"
          :disabled="disabled"
          @commit="v => studio.execute(setServiceIngress(id, v === NO_ACCESS ? undefined : v as CloudService['ingress']))"
        />
        <SwitchField
          label="Set the number of copies"
          :value="props.service.scaling !== undefined"
          :disabled="disabled"
          @commit="v => studio.execute(setServiceScaling(id, v ? DEFAULT_SCALING : undefined))"
        />
        <template v-if="props.service.scaling">
          <NumberField
            label="Fewest copies"
            :value="props.service.scaling.minReplicas"
            :min="0"
            :max="MAX_COPIES"
            :disabled="disabled"
            @commit="v => studio.execute(setServiceScaling(id, withBound(props.service.scaling!, 'minReplicas', v)))"
          />
          <NumberField
            label="Most copies"
            :value="props.service.scaling.maxReplicas"
            :min="1"
            :max="MAX_COPIES"
            :disabled="disabled"
            @commit="v => studio.execute(setServiceScaling(id, withBound(props.service.scaling!, 'maxReplicas', v)))"
          />
        </template>
      </InspectorSection>

      <InspectorSection title="Differences per environment">
        <template v-if="environments.length === 0">
          <p class="text-sm text-text-muted">
            Add environments to record what differs in each.
          </p>
          <Button
            variant="outline"
            size="sm"
            class="w-fit"
            @click="emit('overview')"
          >
            Go to environments
          </Button>
        </template>
        <fieldset
          v-for="{ environment, own } in environments"
          :key="environment.id"
          class="grid min-w-0 gap-3.5 rounded-lg border border-line p-3"
          :data-environment="environment.id"
        >
          <legend class="px-1 text-sm font-medium [overflow-wrap:anywhere] text-text">
            {{ environment.name }}
          </legend>
          <SwitchField
            label="Used here"
            :value="own.used"
            :disabled="disabled"
            @commit="v => changeOwn(own, { used: v })"
          />
          <template v-if="own.used">
            <TextField
              label="Size"
              :value="own.size ?? ''"
              :validate="optionalName"
              :disabled="disabled"
              placeholder="e.g. smallest tier"
              help="In your own words. Cascade does not check sizes or prices."
              @commit="v => changeOwn(own, { size: v || undefined })"
            />
            <template v-if="container">
              <SwitchField
                label="Own number of copies"
                :value="own.scaling !== undefined"
                :disabled="disabled"
                @commit="v => changeOwn(own, { scaling: v ? props.service.scaling ?? DEFAULT_SCALING : undefined })"
              />
              <template v-if="own.scaling">
                <NumberField
                  label="Fewest copies"
                  :value="own.scaling.minReplicas"
                  :min="0"
                  :max="MAX_COPIES"
                  :disabled="disabled"
                  @commit="v => changeOwn(own, { scaling: withBound(own.scaling!, 'minReplicas', v) })"
                />
                <NumberField
                  label="Most copies"
                  :value="own.scaling.maxReplicas"
                  :min="1"
                  :max="MAX_COPIES"
                  :disabled="disabled"
                  @commit="v => changeOwn(own, { scaling: withBound(own.scaling!, 'maxReplicas', v) })"
                />
              </template>
            </template>
          </template>
        </fieldset>
      </InspectorSection>

      <InspectorSection title="Connections">
        <ul
          v-if="connections.length > 0"
          class="grid gap-1 text-sm"
        >
          <li
            v-for="connection in connections"
            :key="connection.id"
          >
            <button
              type="button"
              class="text-left [overflow-wrap:anywhere] text-text underline-offset-2 hover:underline"
              @click="studio.select({ nodeIds: [], edgeIds: [], connectionIds: [connection.id] })"
            >
              {{ connection.text }}
            </button>
          </li>
        </ul>
        <div data-connect-to>
          <SelectField
            label="Connect to"
            :value="connectTo"
            :options="connectOptions"
            :disabled="disabled || connectOptions.length === 0"
            @commit="v => connectTo = v"
          />
        </div>
        <DisabledReason
          v-slot="{ describedBy }"
          :reason="connectReason"
        >
          <Button
            variant="outline"
            size="sm"
            class="w-fit"
            :disabled="!!connectReason"
            :aria-describedby="describedBy"
            data-testid="connect-service"
            @click="connect"
          >
            <Plus aria-hidden="true" /> Connect <ArrowRight aria-hidden="true" />
          </Button>
        </DisabledReason>
      </InspectorSection>

      <InspectorSection title="Notes">
        <Label
          :for="`service-notes-${id}`"
          class="sr-only"
        >Notes</Label>
        <textarea
          :id="`service-notes-${id}`"
          v-model="notes"
          rows="3"
          :disabled="disabled"
          :aria-invalid="notesError ? true : undefined"
          :aria-describedby="notesError ? `service-notes-error-${id}` : undefined"
          placeholder="Anything the plan should say about it"
          class="min-h-16 w-full rounded-md border border-control-border bg-canvas px-3 py-2 text-sm text-text outline-none placeholder:text-text-muted focus-visible:border-mint disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-failure"
          @change="commitNotes"
        />
        <p
          v-if="notesError"
          :id="`service-notes-error-${id}`"
          role="alert"
          class="text-xs text-failure"
        >
          {{ notesError }}
        </p>
      </InspectorSection>

      <div class="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          :disabled="disabled"
          @click="hide"
        >
          <EyeOff aria-hidden="true" /> Remove from this page
        </Button>
        <Button
          variant="danger"
          size="sm"
          :disabled="disabled"
          @click="emit('delete')"
        >
          <Trash2 aria-hidden="true" /> Delete service
        </Button>
        <p
          v-if="editReason"
          class="w-full text-xs text-text-muted"
        >
          {{ editReason }}
        </p>
      </div>
    </div>
  </SidePanel>
</template>
