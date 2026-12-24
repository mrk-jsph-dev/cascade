<script setup lang="ts">
import type { DesignDecision } from '@cascade/model'
import { ChevronLeft, FileCheck, Plus, Trash2, X } from '@lucide/vue'
import { computed, nextTick, reactive, ref, useId, useTemplateRef, watch } from 'vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import {
  addDecision, DECISION_STATUS_LABEL, DECISION_STATUSES, decisionErrors, MAX_DECISIONS, MAX_RELATED, recordNumber, relatedOptions,
  removeDecision, supersedeDecision, updateDecision, type DecisionErrors,
} from '~/studio/decisions'

/**
 * The project's recorded architecture decisions. The list shows each record with the number the
 * plan gives it; a form adds or edits one and changes nothing until it is saved, as one undoable
 * step. Deleting asks first, because the records after it get new numbers, and offers Superseded
 * as the way to keep the history.
 */
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ restoreFocus: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()

const editReason = computed(() => (studio.editable.value ? undefined : 'Editing is unavailable here.'))
const decisions = computed(() => doc.value.design.decisions)
const addReason = computed(() => editReason.value ?? (decisions.value.length >= MAX_DECISIONS ? `A project can have at most ${MAX_DECISIONS} decisions.` : undefined))

/**
 * What the form is for: the decision with this id, or a new one when the id is undefined. Null while
 * the list shows. An imported file can use any word as an id, so no id value can stand for "new".
 */
const editing = ref<{ id: string | undefined } | null>(null)
const deleting = ref<string | null>(null)
const draft = reactive<{ title: string, statement: string, rationale: string, status: string, relatedIds: string[] }>({
  title: '', statement: '', rationale: '', status: 'proposed', relatedIds: [],
})
const errors = ref<DecisionErrors>({})
/** The draft as the form opened, to tell whether leaving would lose anything. */
const original = ref('')
/** Where the user was going when the form asked about unsaved changes. */
const leaving = ref<'list' | 'close' | null>(null)
const titleId = useId()
const titleErrorId = useId()
const discardId = useId()
const body = useTemplateRef<HTMLElement>('body')
const discardQuestion = useTemplateRef<HTMLElement>('discardQuestion')

watch(open, (value) => {
  if (!value) return
  editing.value = null
  deleting.value = null
  leaving.value = null
}, { immediate: true })

/** Focuses an element of the view just shown, so the keyboard never falls back to the page. */
async function focusOn(selector: string): Promise<void> {
  await nextTick()
  body.value?.querySelector<HTMLElement>(selector)?.focus()
}

function startEditing(decision?: DesignDecision): void {
  deleting.value = null
  errors.value = {}
  draft.title = decision?.title ?? ''
  draft.statement = decision?.statement ?? ''
  draft.rationale = decision?.rationale ?? ''
  draft.status = decision?.status ?? 'proposed'
  draft.relatedIds = [...decision?.relatedIds ?? []]
  original.value = JSON.stringify(draft)
  editing.value = { id: decision?.id }
  void focusOn('[data-decision-title]')
}

function showList(focusId?: string): void {
  editing.value = null
  void focusOn(focusId ? `[data-decision="${focusId}"]` : '[data-add-decision]')
}

/** Leaves the form for the list or closes the dialog, asking first when the draft has changes. */
function leave(to: 'list' | 'close'): void {
  if (editing.value && !leaving.value && JSON.stringify(draft) !== original.value) {
    leaving.value = to
    void nextTick(() => discardQuestion.value?.querySelector('button')?.focus())
    return
  }
  // Escape while the question shows means "keep", so a repeated key press cannot lose the text.
  if (leaving.value) keepEditing()
  else if (to === 'list') showList(editing.value?.id)
  else open.value = false
}

function keepEditing(): void {
  leaving.value = null
  void focusOn('[data-decision-title]')
}

function discard(): void {
  const to = leaving.value
  leaving.value = null
  if (to === 'close') open.value = false
  else showList(editing.value?.id)
}

function save(): void {
  errors.value = decisionErrors(draft)
  if (Object.keys(errors.value).length > 0) {
    void focusOn('[aria-invalid="true"]')
    return
  }
  const input = { ...draft, status: draft.status as DesignDecision['status'] }
  const id = editing.value?.id
  if (id === undefined) {
    const { command, decisionId } = addDecision(input)
    if (studio.execute(command)) showList(decisionId)
  }
  else if (studio.execute(updateDecision(id, input))) {
    showList(id)
  }
}

function askToDelete(id: string): void {
  deleting.value = id
  void focusOn('[data-cancel-delete]')
}

function cancelDelete(): void {
  const id = deleting.value
  deleting.value = null
  void focusOn(`[data-decision="${id}"]`)
}

function supersede(id: string): void {
  if (!studio.execute(supersedeDecision(id))) return
  deleting.value = null
  void focusOn(`[data-decision="${id}"]`)
}

function remove(id: string): void {
  if (!studio.execute(removeDecision(id))) return
  deleting.value = null
  void focusOn('[data-add-decision]')
}

// --- Links ---------------------------------------------------------------------------------------
const linkable = computed(() => relatedOptions(doc.value, editing.value?.id))
const linkLabel = (id: string) => linkable.value.find(o => o.value === id)?.label ?? id
const available = computed(() => linkable.value.filter(o => !draft.relatedIds.includes(o.value)))
/** Choosing an item adds it, and the select is ready for the next one. */
const nextLink = computed({
  get: () => '',
  set: (id: string) => {
    if (id && !draft.relatedIds.includes(id) && draft.relatedIds.length < MAX_RELATED) draft.relatedIds.push(id)
  },
})
const linkHelp = computed(() => (draft.relatedIds.length >= MAX_RELATED
  ? `A decision can have at most ${MAX_RELATED} links.`
  : 'Components, connections and other parts of the design this decision is about.'))

const heading = computed(() => (editing.value === null ? 'Decisions' : editing.value.id === undefined ? 'Add decision' : 'Edit decision'))
</script>

<template>
  <Dialog
    :open="open"
    @update:open="value => value ? open = true : leave('close')"
  >
    <DialogContent
      class="flex max-h-[90dvh] flex-col gap-0 border-line bg-panel p-0 sm:max-w-2xl"
      @close-auto-focus.prevent="emit('restoreFocus')"
    >
      <DialogHeader class="flex flex-row items-center gap-3 border-b border-line py-4 pr-12 pl-6 text-left">
        <FileCheck
          class="size-6 shrink-0 text-mint"
          aria-hidden="true"
        />
        <DialogTitle class="text-xl">
          {{ heading }}
        </DialogTitle>
        <DialogDescription class="sr-only">
          Architecture decisions recorded for {{ doc.name }}. Each becomes one record in the plan.
        </DialogDescription>
      </DialogHeader>

      <div
        ref="body"
        class="min-h-0 flex-1 overflow-y-auto px-6 py-5"
      >
        <div
          v-if="editing === null"
          class="grid gap-4"
        >
          <p class="text-sm text-text-muted">
            Record what was decided and why. The plan gives each decision its own numbered file, in this order.
          </p>
          <ul
            v-if="decisions.length > 0"
            class="grid gap-1"
            aria-label="Decisions"
          >
            <li
              v-for="(decision, index) in decisions"
              :key="decision.id"
              class="rounded-lg hover:bg-elevated/60"
            >
              <div class="flex items-center gap-2 p-1">
                <button
                  type="button"
                  class="grid min-w-0 flex-1 gap-0.5 rounded-md px-2 py-1.5 text-left"
                  :data-decision="decision.id"
                  @click="startEditing(decision)"
                >
                  <span class="text-sm font-semibold break-words text-text">{{ decision.title }}</span>
                  <span class="text-xs text-text-muted">{{ recordNumber(index) }} · {{ DECISION_STATUS_LABEL[decision.status] }}</span>
                </button>
                <IconButton
                  :label="`Delete decision ${decision.title}`"
                  :icon="Trash2"
                  size="icon-sm"
                  :disabled-reason="editReason"
                  @click="askToDelete(decision.id)"
                />
              </div>
              <div
                v-if="deleting === decision.id"
                class="mx-3 mb-3 grid gap-3 rounded-lg bg-elevated p-3"
                role="group"
                :aria-label="`Delete ${decision.title}?`"
              >
                <p class="text-xs text-text">
                  {{ index < decisions.length - 1 ? 'Deleting removes this record, and the records after it get new numbers.' : 'Deleting removes this record from the plan.' }}
                  <template v-if="decision.status !== 'superseded'">
                    To keep the history, mark it as superseded instead.
                  </template>
                </p>
                <div class="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    data-cancel-delete
                    @click="cancelDelete"
                  >
                    Cancel
                  </Button>
                  <Button
                    v-if="decision.status !== 'superseded'"
                    variant="outline"
                    size="sm"
                    @click="supersede(decision.id)"
                  >
                    Mark superseded
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    @click="remove(decision.id)"
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </li>
          </ul>
          <p
            v-else
            class="text-sm text-text-muted"
          >
            No decisions recorded yet.
          </p>
          <div>
            <DisabledReason
              v-slot="{ describedBy }"
              :reason="addReason"
            >
              <Button
                variant="outline"
                size="sm"
                data-add-decision
                :disabled="!!addReason"
                :aria-describedby="describedBy"
                @click="startEditing()"
              >
                <Plus aria-hidden="true" /> Add decision
              </Button>
            </DisabledReason>
          </div>
        </div>

        <form
          v-else
          id="decision-form"
          class="grid gap-4"
          :aria-label="heading"
          @submit.prevent="save"
        >
          <div class="grid gap-1.5">
            <Label :for="titleId">Title</Label>
            <Input
              :id="titleId"
              v-model="draft.title"
              data-decision-title
              autocomplete="off"
              :disabled="!!editReason"
              :aria-invalid="errors.title ? true : undefined"
              :aria-describedby="errors.title ? titleErrorId : undefined"
            />
            <p
              v-if="errors.title"
              :id="titleErrorId"
              class="text-xs text-failure"
            >
              {{ errors.title }}
            </p>
          </div>
          <StackedSelect
            v-model="draft.status"
            label="Status"
            :options="DECISION_STATUSES"
            :help="DECISION_STATUSES.find(s => s.value === draft.status)?.description"
            :disabled="!!editReason"
          />
          <LinesField
            v-model="draft.statement"
            label="Decision"
            help="What was decided."
            :error="errors.statement"
            :disabled="!!editReason"
          />
          <LinesField
            v-model="draft.rationale"
            label="Rationale"
            help="Why, and what else was considered."
            :error="errors.rationale"
            :disabled="!!editReason"
          />
          <div class="grid gap-2">
            <StackedSelect
              v-model="nextLink"
              label="Related to"
              placeholder="Add a link…"
              :options="available"
              :help="linkHelp"
              :disabled="!!editReason || available.length === 0 || draft.relatedIds.length >= MAX_RELATED"
            />
            <ul
              v-if="draft.relatedIds.length > 0"
              class="grid gap-1"
              aria-label="Related items"
            >
              <li
                v-for="id in draft.relatedIds"
                :key="id"
                class="flex items-center gap-2 text-sm text-text"
              >
                <span class="min-w-0 flex-1 break-words">{{ linkLabel(id) }}</span>
                <IconButton
                  :label="`Remove link to ${linkLabel(id)}`"
                  :icon="X"
                  size="icon-sm"
                  :disabled-reason="editReason"
                  @click="draft.relatedIds = draft.relatedIds.filter(r => r !== id)"
                />
              </li>
            </ul>
          </div>
        </form>
      </div>

      <DialogFooter class="border-t border-line px-6 py-4">
        <Button
          v-if="editing === null"
          variant="outline"
          @click="open = false"
        >
          Close
        </Button>
        <div
          v-else-if="leaving"
          ref="discardQuestion"
          class="flex flex-1 flex-wrap items-center justify-end gap-2"
          role="group"
          :aria-labelledby="discardId"
        >
          <p
            :id="discardId"
            class="mr-auto text-sm text-text"
          >
            Discard your changes?
          </p>
          <Button
            variant="outline"
            @click="keepEditing"
          >
            Keep editing
          </Button>
          <Button
            variant="destructive"
            @click="discard"
          >
            Discard
          </Button>
        </div>
        <template v-else>
          <Button
            variant="outline"
            @click="leave('list')"
          >
            <ChevronLeft aria-hidden="true" /> Back
          </Button>
          <DisabledReason
            v-slot="{ describedBy }"
            :reason="editReason"
          >
            <Button
              type="submit"
              form="decision-form"
              :disabled="!!editReason"
              :aria-describedby="describedBy"
            >
              Save decision
            </Button>
          </DisabledReason>
        </template>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
