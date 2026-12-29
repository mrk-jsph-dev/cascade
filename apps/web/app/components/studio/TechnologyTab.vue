<script setup lang="ts">
import type { CapabilityGroup, Node } from '@cascade/model'
import { ChevronLeft, ChevronRight, LoaderCircle, Plus } from '@lucide/vue'
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { toast } from 'vue-sonner'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import { useCatalog } from '~/composables/useCatalog'
import { useLayoutTier } from '~/composables/useLayoutTier'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { applyRuntime, chooseRuntime, CODE_KINDS, describeLanguageChange } from '~/studio/componentLanguage'
import { setTechnology, type TechnologyValue } from '~/studio/designCommands'
import { describeDecision } from '~/studio/readiness'
import { capabilitiesFor, choiceLabel, everyChoiceListed as showAll, selectionFor, type CapabilityChoices } from '~/studio/technologyOptions'

/**
 * The component's technology choices, one row per capability the catalog covers for its kind.
 * Each row shows the current choice and where it came from. On wide layouts the picker opens in a
 * popover anchored to the row; in a drawer it replaces the list, so only one overlay is open.
 */
const props = defineProps<{ node: Node }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const { catalog, failed } = useCatalog()
const tier = useLayoutTier()
const docked = computed(() => tier.value === 'wide')
const disabled = computed(() => !studio.editable.value)

/** A label inside a sentence: "Data access" becomes "data access", and "API style" stays. */
const inSentence = (label: string) => /^[A-Z]{2}/.test(label) ? label : label.charAt(0).toLowerCase() + label.slice(1)

const rows = computed(() => (catalog.value ? capabilitiesFor(props.node, catalog.value, doc.value) : []))
/** Rows that appear once the component is connected (to a database, broker, cache or caller). */
const waiting = computed(() => {
  if (!catalog.value) return []
  const shown = new Set(rows.value.map(r => r.capability))
  return capabilitiesFor(props.node, catalog.value).filter(r => !shown.has(r.capability)).map(r => inSentence(r.label))
})
/** The oldest check date, only when every row of catalog options has one: the note speaks for all of them. */
const verifiedOn = computed(() => {
  const dates = rows.value.filter(r => r.capability !== 'hosting').map(r => r.verifiedOn)
  return dates.every(d => d !== undefined) ? dates.sort()[0] : undefined
})
/**
 * A component can have eight choices, most of them open for a long time. The first and those made are
 * listed; the others wait behind a button, and once asked for they stay for every component.
 */
const FEW = 3
const listed = computed(() => (showAll.value || rows.value.length <= FEW ? rows.value : rows.value.filter((row, i) => i === 0 || current(row.capability))))
const folded = computed(() => rows.value.length - listed.value.length)
const current = (capability: CapabilityGroup) => selectionFor(doc.value.design.technologies, props.node.id, capability)

function valueText(row: CapabilityChoices): string {
  const selection = current(row.capability)
  if (!selection) return 'Not chosen yet'
  if (selection.choice !== undefined) return choiceLabel(row, selection.choice)
  return selection.decision.status === 'delegated' ? 'Left to the coding agent' : 'Not chosen yet'
}

/** What the button does not say: how the choice was made, or what the catalog would take. */
function provenance(row: CapabilityChoices): string | undefined {
  const selection = current(row.capability)
  if (selection?.choice !== undefined) return describeDecision(selection.decision)
  const fallback = row.catalogDefault && row.options.find(o => o.id === row.catalogDefault)
  return fallback && !selection ? `Catalog default: ${fallback.label}` : undefined
}

async function showEvery(): Promise<void> {
  const first = rows.value.find(row => !listed.value.includes(row))
  showAll.value = true
  await nextTick()
  root.value?.querySelector<HTMLElement>(`[data-capability="${first?.capability}"]`)?.focus()
}

const openCapability = ref<CapabilityGroup>()
const inlineRow = computed(() => (docked.value ? undefined : rows.value.find(r => r.capability === openCapability.value)))
const root = useTemplateRef<HTMLElement>('root')

function choose(row: CapabilityChoices, value: TechnologyValue): void {
  if (row.capability === 'language-framework' && typeof value === 'object' && catalog.value && CODE_KINDS.has(props.node.kind)) {
    chooseLanguage(value.choice)
    return
  }
  if (studio.execute(setTechnology({ level: 'component', targetId: props.node.id }, row.capability, value))) void closePicker()
}

/** Records the runtime and says what it cleared, since those rows may be out of view. */
function chooseLanguage(runtimeId: string): void {
  const { effect } = applyRuntime(doc.value, props.node.id, runtimeId, catalog.value!, 'preview')
  if (!studio.execute(chooseRuntime(props.node.id, runtimeId, catalog.value!))) return
  void closePicker()
  const message = describeLanguageChange(effect)
  if (!message) return
  const changed = doc.value
  toast(message, {
    action: {
      label: 'Undo',
      onClick: () => {
        // A later edit would be undone instead of this one.
        if (doc.value === changed) studio.travel('undo')
        else toast.info('You have made other changes since. Use Undo to step back through them.')
      },
    },
  })
}

async function closePicker(): Promise<void> {
  const capability = openCapability.value
  openCapability.value = undefined
  if (docked.value || !capability) return
  await nextTick()
  root.value?.querySelector<HTMLElement>(`[data-capability="${capability}"]`)?.focus()
}

function onInlineKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return
  // Escape closes the picker only, not the drawer around it.
  event.stopPropagation()
  void closePicker()
}

async function openInline(capability: CapabilityGroup): Promise<void> {
  openCapability.value = capability
  await nextTick()
  root.value?.querySelector<HTMLElement>('[data-picker-heading]')?.focus()
}
</script>

<template>
  <div
    ref="root"
    class="grid gap-3"
  >
    <p
      v-if="!catalog"
      class="flex items-center gap-2 text-sm text-text-muted"
      role="status"
    >
      <template v-if="failed">
        The catalog is unavailable, so technologies cannot be chosen right now.
      </template>
      <template v-else>
        <LoaderCircle
          class="size-4 animate-spin"
          aria-hidden="true"
        />Loading the catalog…
      </template>
    </p>
    <p
      v-else-if="rows.length === 0"
      class="text-sm text-text-muted"
    >
      The catalog has no technology choices for this kind of component.
    </p>

    <section
      v-else-if="inlineRow"
      class="grid gap-3.5"
      aria-labelledby="technology-picker-heading"
      @keydown="onInlineKeydown"
    >
      <div class="flex items-center gap-1">
        <IconButton
          label="Back to technologies"
          :icon="ChevronLeft"
          size="icon-sm"
          @click="closePicker"
        />
        <h3
          id="technology-picker-heading"
          data-picker-heading
          tabindex="-1"
          class="text-sm font-semibold text-text outline-none"
        >
          Choose {{ inSentence(inlineRow.label) }}
        </h3>
      </div>
      <TechnologyPicker
        :choices="inlineRow"
        :current="current(inlineRow.capability)"
        :disabled="disabled"
        @choose="v => choose(inlineRow!, v)"
      />
    </section>

    <ul
      v-else
      class="grid gap-3.5"
      aria-label="Technologies"
    >
      <li
        v-for="row in listed"
        :key="row.capability"
        class="grid gap-1.5"
      >
        <span
          :id="`tech-${props.node.id}-${row.capability}`"
          class="text-sm leading-snug font-medium text-text"
        >{{ row.label }}</span>
        <Popover
          v-if="docked"
          :open="openCapability === row.capability"
          @update:open="v => openCapability = v ? row.capability : undefined"
        >
          <PopoverTrigger as-child>
            <button
              type="button"
              class="flex h-10 w-full items-center gap-2 rounded-md border border-control-border bg-canvas px-3 text-left text-sm text-text hover:bg-elevated focus-visible:outline-2 focus-visible:outline-focus"
              :aria-label="`${row.label}: ${valueText(row)}`"
              :data-capability="row.capability"
            >
              <span
                :id="`tech-${props.node.id}-${row.capability}-value`"
                class="min-w-0 flex-1 truncate"
              >{{ valueText(row) }}</span>
              <ChevronRight
                class="size-4 shrink-0 text-text-muted"
                aria-hidden="true"
              />
            </button>
          </PopoverTrigger>
          <PopoverContent
            side="left"
            align="start"
            :side-offset="12"
            :collision-padding="16"
            class="w-96 border-line bg-panel"
          >
            <h3
              :id="`tech-${props.node.id}-${row.capability}-picker`"
              class="mb-3 text-sm font-semibold text-text"
            >
              Choose {{ inSentence(row.label) }}
            </h3>
            <TechnologyPicker
              :choices="row"
              :current="current(row.capability)"
              :disabled="disabled"
              @choose="v => choose(row, v)"
            />
          </PopoverContent>
        </Popover>
        <button
          v-else
          type="button"
          class="flex h-10 w-full items-center gap-2 rounded-md border border-control-border bg-canvas px-3 text-left text-sm text-text hover:bg-elevated focus-visible:outline-2 focus-visible:outline-focus"
          :aria-label="`${row.label}: ${valueText(row)}`"
          :data-capability="row.capability"
          @click="openInline(row.capability)"
        >
          <span
            :id="`tech-${props.node.id}-${row.capability}-value`"
            class="min-w-0 flex-1 truncate"
          >{{ valueText(row) }}</span>
          <ChevronRight
            class="size-4 shrink-0 text-text-muted"
            aria-hidden="true"
          />
        </button>
        <span
          v-if="provenance(row)"
          class="text-xs text-text-muted"
        >{{ provenance(row) }}</span>
      </li>
    </ul>
    <button
      v-if="!inlineRow && folded > 0"
      type="button"
      class="flex h-9 items-center gap-2 justify-self-start rounded-md px-2 -ml-2 text-sm font-medium text-text-muted hover:bg-elevated hover:text-text focus-visible:outline-2 focus-visible:outline-focus"
      data-testid="more-technologies"
      @click="showEvery"
    >
      <Plus
        class="size-4"
        aria-hidden="true"
      /> {{ folded }} more {{ folded === 1 ? 'choice' : 'choices' }}
    </button>
    <p
      v-if="!inlineRow && folded === 0 && waiting.length"
      class="text-xs text-text-muted"
    >
      More choices ({{ waiting.join(', ') }}) appear when this component is connected to what needs them: callers for the API style, a database, a message broker or a cache.
    </p>
    <p
      v-if="!inlineRow && folded === 0 && verifiedOn"
      class="text-xs text-text-muted"
    >
      Options checked against each project's official pages on {{ verifiedOn }}. The plan records your choice; check the current release before you build.
    </p>
  </div>
</template>
