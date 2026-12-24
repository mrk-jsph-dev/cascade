<script setup lang="ts">
import { ArrowRight, Cable, SlidersHorizontal } from '@lucide/vue'
import { computed, nextTick, watch } from 'vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Popover, PopoverAnchor, PopoverContent } from '~/components/ui/popover'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { refineDraft, setDraftIntent } from '~/studio/commands'
import { checkConnection, EDGE_KIND_LABEL } from '~/studio/connectionRules'
import { findEdge, findNode } from '~/studio/documentEdits'
import { statement } from '~/studio/fieldRules'

/**
 * Pan and zoom move the anchor with a CSS transform, which layout observers do not report, so the
 * docked popover re-measures its anchor every frame while open and hides when it leaves the view.
 *
 * What a selected connection means, edited in place: its communication kind, its direction and,
 * for a draft, its purpose. Anchored to the connection's Edit action on wide layouts and shown as
 * a dialog on narrower ones. Detailed protocol and simulation settings stay in the inspector,
 * which Configure opens.
 */
const props = defineProps<{ docked: boolean }>()
const emit = defineEmits<{ configure: [anchor: HTMLElement] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const disabled = computed(() => !studio.editable.value)

const editor = computed(() => studio.connectionEditor.value)
const edge = computed(() => (editor.value ? findEdge(doc.value, editor.value.edgeId) : undefined))
const source = computed(() => (edge.value ? findNode(doc.value, edge.value.source.nodeId) : undefined))
const target = computed(() => (edge.value ? findNode(doc.value, edge.value.target.nodeId) : undefined))

const open = computed({
  get: () => edge.value !== undefined,
  set: (value: boolean) => {
    if (!value) close()
  },
})

let restoreTo: HTMLElement | null = null

function close(focus = true): void {
  restoreTo = focus ? editor.value?.anchor ?? null : null
  studio.connectionEditor.value = null
}

/** A draft opened by a double-click starts at its purpose field rather than the first control. */
function onOpenAutoFocus(event: Event): void {
  if (!editor.value?.focusIntent || edge.value?.kind !== 'draft') return
  event.preventDefault()
  void nextTick(() => document.querySelector<HTMLInputElement>('[data-connection-popover] [data-draft-intent] input')?.focus())
}

function restoreFocus(event: Event): void {
  event.preventDefault()
  const anchor = restoreTo
  restoreTo = null
  if (anchor?.isConnected) anchor.focus()
}

// The popover belongs to one selected connection: it closes when the selection moves on or the
// connection is deleted (by undo, for example). Checked at once too, because the selection can move
// while this component's code is still loading.
watch(studio.selection, (selection) => {
  if (editor.value && !(selection.edgeIds.length === 1 && selection.edgeIds[0] === editor.value.edgeId)) close(false)
}, { immediate: true })

/** The kind a draft would become, or why it cannot be refined. */
const refinement = computed(() => {
  if (edge.value?.kind !== 'draft' || !source.value || !target.value) return undefined
  return checkConnection(source.value, target.value, doc.value.edges.filter(e => e.id !== edge.value!.id))
})

const KIND_DESCRIPTION = {
  http: 'Synchronous request (HTTP)',
  publish: 'Asynchronous message (publish)',
  consume: 'Asynchronous message (consume)',
  persistence: 'Database access (SQL)',
  cache: 'Cache access',
  draft: 'Not chosen yet (draft)',
  uses: 'Described relationship (not simulated)',
} as const

function refine(): void {
  if (edge.value) studio.execute(refineDraft(edge.value.id))
}

const intent = computed(() => (edge.value?.kind === 'draft' ? edge.value.spec.intent ?? '' : ''))
const intentRule = (text: string) => (text.trim() === '' ? null : statement(text))

function changeEnd(end: 'source' | 'target'): void {
  if (!edge.value) return
  const edgeId = edge.value.id
  close(false)
  void nextTick(() => {
    studio.reconnectEnd.value = { edgeId, end }
  })
}

function configure(): void {
  const anchor = editor.value?.anchor
  close(false)
  if (anchor) emit('configure', anchor)
}
</script>

<template>
  <component
    :is="props.docked ? Popover : Dialog"
    v-model:open="open"
  >
    <PopoverAnchor
      v-if="props.docked && editor"
      :reference="editor.anchor"
    />
    <component
      :is="props.docked ? PopoverContent : DialogContent"
      v-if="edge"
      side="bottom"
      align="start"
      :side-offset="8"
      :collision-padding="16"
      update-position-strategy="always"
      hide-when-detached
      class="w-80 border-line bg-panel p-0 sm:max-w-sm"
      :aria-label="props.docked ? 'Connection' : undefined"
      data-connection-popover
      data-testid="connection-popover"
      @open-auto-focus="onOpenAutoFocus"
      @close-auto-focus="restoreFocus"
    >
      <component
        :is="props.docked ? 'header' : DialogHeader"
        class="flex flex-row items-center gap-2 border-b border-line px-4 py-3"
      >
        <Cable
          class="size-4 text-mint"
          aria-hidden="true"
        />
        <component
          :is="props.docked ? 'h2' : DialogTitle"
          class="text-sm font-semibold text-text"
        >
          Connection
        </component>
        <DialogDescription
          v-if="!props.docked"
          class="sr-only"
        >
          What this connection means.
        </DialogDescription>
      </component>
      <div class="grid gap-4 p-4">
        <section class="grid gap-1.5">
          <h3 class="text-xs font-semibold text-text">
            Communication
          </h3>
          <p class="text-sm text-text">
            {{ KIND_DESCRIPTION[edge.kind] }}
          </p>
          <template v-if="edge.kind === 'draft'">
            <DisabledReason
              v-slot="{ describedBy }"
              :reason="disabled ? 'Editing is unavailable here.' : refinement && !refinement.ok ? refinement.reason : undefined"
            >
              <Button
                variant="outline"
                size="sm"
                :disabled="disabled || !refinement?.ok"
                :aria-describedby="describedBy"
                @click="refine"
              >
                Use {{ refinement?.ok ? EDGE_KIND_LABEL[refinement.kind] : 'a supported kind' }}
              </Button>
            </DisabledReason>
            <p
              v-if="refinement && !refinement.ok"
              class="text-xs text-text-muted"
            >
              {{ refinement.reason }} It stays a draft, outside simulation, and the plan is marked as a draft.
            </p>
          </template>
          <p
            v-else
            class="text-xs text-text-muted"
          >
            Set by the kinds of the two components.
          </p>
        </section>
        <section class="grid gap-1.5">
          <h3 class="text-xs font-semibold text-text">
            Direction
          </h3>
          <p class="flex flex-wrap items-center gap-1.5 text-sm text-text">
            {{ source?.name }}<ArrowRight
              class="size-3.5"
              aria-label="to"
            />{{ target?.name }}
          </p>
          <div class="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              :disabled="disabled"
              @click="changeEnd('source')"
            >
              Change source…
            </Button>
            <Button
              variant="outline"
              size="sm"
              :disabled="disabled"
              @click="changeEnd('target')"
            >
              Change target…
            </Button>
          </div>
        </section>
        <section
          v-if="edge.kind === 'draft'"
          class="grid gap-1.5"
        >
          <TextField
            data-draft-intent
            label="Purpose"
            :value="intent"
            :validate="intentRule"
            :disabled="disabled"
            placeholder="What it is for"
            help="What you mean by this connection, in your own words."
            @commit="v => studio.execute(setDraftIntent(edge!.id, v.trim()))"
          />
        </section>
      </div>
      <footer class="flex justify-end gap-2 border-t border-line px-4 py-3">
        <Button
          variant="ghost"
          size="sm"
          @click="close()"
        >
          Close
        </Button>
        <Button
          size="sm"
          @click="configure"
        >
          <SlidersHorizontal aria-hidden="true" /> Configure
        </Button>
      </footer>
    </component>
  </component>
</template>
