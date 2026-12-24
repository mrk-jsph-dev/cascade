<script setup lang="ts">
import { createId, type ApplicationModule, type DependencyRule, type Node } from '@cascade/model'
import { Check, ChevronLeft, Folder, FolderOpen, Plus, Trash2 } from '@lucide/vue'
import { computed, reactive, ref, watch } from 'vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { applicationOf, setApplicationStructure, type ApplicationStructure } from '~/studio/designCommands'
import { ORGANIZATIONS } from '~/studio/designOptions'
import { displayName, statement } from '~/studio/fieldRules'
import { structurePreview } from '~/studio/structurePreview'

/**
 * How the application that contains a component organizes its code: the organization, its
 * modules (feature boundaries), which modules may depend on which (shared code) and conventions
 * such as test layout. Edits stay in the dialog until "Use structure" applies them as one
 * undoable command; Back discards them. The folder tree is an illustration only.
 */
const props = defineProps<{ node: Node }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ restoreFocus: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const disabled = computed(() => !studio.editable.value)

const app = computed(() => applicationOf(doc.value, props.node.id))
const draft = reactive<{ organization: ApplicationStructure['organization'], modules: ApplicationModule[], dependencyRules: DependencyRule[], conventions: string }>({
  organization: 'unresolved',
  modules: [],
  dependencyRules: [],
  conventions: '',
})
const newModule = ref('')
const moduleError = ref<string | null>(null)
const conventionsError = ref<string | null>(null)

// Each opening starts from the saved structure.
watch(open, (value) => {
  if (!value) return
  const current = app.value
  draft.organization = current?.organization ?? (current?.organizationDecision.status === 'delegated' ? 'delegated' : 'unresolved')
  draft.modules = current ? current.modules.map(m => ({ ...m })) : []
  draft.dependencyRules = current ? current.dependencyRules.map(r => ({ ...r })) : []
  draft.conventions = current?.conventions.join('\n') ?? ''
  newModule.value = ''
  moduleError.value = null
  conventionsError.value = null
}, { immediate: true })

const ORGANIZATION_OPTIONS = [
  ...ORGANIZATIONS.map(o => ({ value: o.value, label: o.label })),
  { value: 'unresolved', label: 'Not decided yet' },
  { value: 'delegated', label: 'Leave to the coding agent' },
]
const chosen = computed(() => ORGANIZATIONS.find(o => o.value === draft.organization))
const tree = computed(() => structurePreview(chosen.value?.value, app.value?.name ?? props.node.name, draft.modules.map(m => m.name)))

function addModule(): void {
  const name = newModule.value.trim()
  moduleError.value = displayName(name) ?? (draft.modules.some(m => m.name.toLowerCase() === name.toLowerCase()) ? 'Another module already uses this name.' : null)
    ?? (draft.modules.length >= 32 ? 'Use at most 32 modules.' : null)
  if (moduleError.value) return
  draft.modules.push({ id: createId(), name, responsibility: '' })
  newModule.value = ''
}

function removeModule(id: string): void {
  draft.modules = draft.modules.filter(m => m.id !== id)
  draft.dependencyRules = draft.dependencyRules.filter(r => r.fromModuleId !== id && r.toModuleId !== id)
}

const ruleFrom = ref('')
const ruleTo = ref('')
const ruleKind = ref<DependencyRule['rule']>('allowed')
const moduleOptions = computed(() => draft.modules.map(m => ({ value: m.id, label: m.name })))
const canAddRule = computed(() => ruleFrom.value !== '' && ruleTo.value !== '' && ruleFrom.value !== ruleTo.value
  && !draft.dependencyRules.some(r => r.fromModuleId === ruleFrom.value && r.toModuleId === ruleTo.value))

function addRule(): void {
  if (!canAddRule.value) return
  draft.dependencyRules.push({ id: createId(), fromModuleId: ruleFrom.value, toModuleId: ruleTo.value, rule: ruleKind.value })
}

const moduleName = (id: string) => draft.modules.find(m => m.id === id)?.name ?? id

function apply(): void {
  const conventions = draft.conventions.split('\n').map(l => l.trim()).filter(Boolean)
  conventionsError.value = conventions.length > 20 ? 'Use at most 20 conventions.' : conventions.map(statement).find(Boolean) ?? null
  if (conventionsError.value) return
  const structure: ApplicationStructure = {
    organization: draft.organization,
    modules: draft.modules.map(m => ({ ...m })),
    dependencyRules: draft.dependencyRules.map(r => ({ ...r })),
    conventions,
  }
  if (studio.execute(setApplicationStructure(props.node.id, structure))) open.value = false
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      class="max-h-[90dvh] gap-0 overflow-y-auto border-line bg-panel p-0 sm:max-w-3xl"
      @close-auto-focus.prevent="emit('restoreFocus')"
    >
      <DialogHeader class="flex flex-row items-center gap-3 border-b border-line px-6 py-4">
        <FolderOpen
          class="size-6 text-mint"
          aria-hidden="true"
        />
        <DialogTitle class="text-xl">
          Project structure
        </DialogTitle>
        <DialogDescription class="sr-only">
          How {{ app?.name ?? props.node.name }} organizes its code.
        </DialogDescription>
      </DialogHeader>
      <div class="grid gap-6 px-6 py-5 md:grid-cols-2">
        <div class="grid content-start gap-4">
          <StackedSelect
            v-model="draft.organization"
            label="Code organization"
            :options="ORGANIZATION_OPTIONS"
            :disabled="disabled"
          />
          <div
            class="rounded-lg border border-line bg-elevated/60 p-4"
            aria-label="Illustrative folder tree"
            role="group"
          >
            <ul
              v-if="tree.length > 0"
              class="grid gap-1.5 text-sm text-text"
            >
              <li
                v-for="(line, index) in tree"
                :key="index"
                class="flex items-center gap-2"
                :style="{ paddingLeft: `${line.depth * 1.25}rem` }"
              >
                <Folder
                  class="size-4 shrink-0 text-mint"
                  aria-hidden="true"
                />{{ line.name }}
              </li>
            </ul>
            <p
              v-else
              class="text-sm text-text-muted"
            >
              {{ draft.organization === 'delegated' ? 'The coding agent proposes the structure while planning.' : 'Choose an organization to preview its folders.' }}
            </p>
          </div>
          <p class="text-xs text-text-muted">
            Illustrative only. Folder names depend on the coding agent's conventions.
          </p>
        </div>

        <div class="grid content-start gap-5">
          <section class="grid gap-1">
            <h3 class="text-sm font-semibold text-text">
              Organization
            </h3>
            <p class="text-sm text-text-muted">
              {{ chosen?.description ?? (draft.organization === 'delegated' ? 'Left to the coding agent.' : 'Not decided yet.') }}
            </p>
          </section>

          <section
            class="grid gap-2"
            aria-labelledby="structure-modules"
          >
            <h3
              id="structure-modules"
              class="text-sm font-semibold text-text"
            >
              Feature boundaries
            </h3>
            <ul
              v-if="draft.modules.length > 0"
              class="grid gap-1"
            >
              <li
                v-for="item in draft.modules"
                :key="item.id"
                class="flex items-center gap-2 text-sm text-text"
              >
                <span class="min-w-0 flex-1 truncate">{{ item.name }}</span>
                <IconButton
                  :label="`Remove module ${item.name}`"
                  :icon="Trash2"
                  size="icon-sm"
                  :disabled-reason="disabled ? 'Editing is unavailable here.' : undefined"
                  @click="removeModule(item.id)"
                />
              </li>
            </ul>
            <p
              v-else
              class="text-xs text-text-muted"
            >
              No modules yet.
            </p>
            <form
              class="flex items-start gap-2"
              @submit.prevent="addModule"
            >
              <div class="grid min-w-0 flex-1 gap-1">
                <Input
                  v-model="newModule"
                  aria-label="New module name"
                  placeholder="Module name, e.g. Orders"
                  :disabled="disabled"
                  :aria-invalid="moduleError ? true : undefined"
                  :aria-describedby="moduleError ? 'structure-module-error' : undefined"
                />
                <p
                  v-if="moduleError"
                  id="structure-module-error"
                  class="text-xs text-failure"
                >
                  {{ moduleError }}
                </p>
              </div>
              <Button
                type="submit"
                variant="outline"
                size="sm"
                class="h-9"
                :disabled="disabled"
              >
                <Plus aria-hidden="true" /> Add
              </Button>
            </form>
          </section>

          <section
            class="grid gap-2"
            aria-labelledby="structure-rules"
          >
            <h3
              id="structure-rules"
              class="text-sm font-semibold text-text"
            >
              Shared code and dependencies
            </h3>
            <ul
              v-if="draft.dependencyRules.length > 0"
              class="grid gap-1"
            >
              <li
                v-for="rule in draft.dependencyRules"
                :key="rule.id"
                class="flex items-center gap-2 text-sm text-text"
              >
                <span class="min-w-0 flex-1">{{ moduleName(rule.fromModuleId) }} {{ rule.rule === 'allowed' ? 'may use' : 'must not use' }} {{ moduleName(rule.toModuleId) }}</span>
                <IconButton
                  label="Remove rule"
                  :icon="Trash2"
                  size="icon-sm"
                  :disabled-reason="disabled ? 'Editing is unavailable here.' : undefined"
                  @click="draft.dependencyRules = draft.dependencyRules.filter(r => r.id !== rule.id)"
                />
              </li>
            </ul>
            <template v-if="draft.modules.length >= 2">
              <div class="grid grid-cols-3 gap-2">
                <StackedSelect
                  v-model="ruleFrom"
                  label="Module"
                  :options="moduleOptions"
                  :disabled="disabled"
                />
                <StackedSelect
                  v-model="ruleKind"
                  label="Rule"
                  :options="[{ value: 'allowed', label: 'may use' }, { value: 'forbidden', label: 'must not use' }]"
                  :disabled="disabled"
                />
                <StackedSelect
                  v-model="ruleTo"
                  label="Module"
                  :options="moduleOptions"
                  :disabled="disabled"
                />
              </div>
              <DisabledReason
                v-slot="{ describedBy }"
                :reason="disabled ? 'Editing is unavailable here.' : canAddRule ? undefined : 'Choose two different modules without a rule between them.'"
              >
                <Button
                  variant="outline"
                  size="sm"
                  :disabled="disabled || !canAddRule"
                  :aria-describedby="describedBy"
                  @click="addRule"
                >
                  <Plus aria-hidden="true" /> Add rule
                </Button>
              </DisabledReason>
            </template>
            <p
              v-else
              class="text-xs text-text-muted"
            >
              Add two modules to say which may depend on which.
            </p>
          </section>

          <LinesField
            v-model="draft.conventions"
            label="Testing and conventions"
            help="One per line, e.g. feature and integration tests per slice."
            :disabled="disabled"
            :error="conventionsError"
          />
          <p class="text-sm text-text-muted">
            Exports a structure specification, not application source files.
          </p>
        </div>
      </div>
      <DialogFooter class="border-t border-line px-6 py-4">
        <Button
          variant="outline"
          @click="open = false"
        >
          <ChevronLeft aria-hidden="true" /> Back
        </Button>
        <Button
          :disabled="disabled"
          @click="apply"
        >
          <Check aria-hidden="true" /> Use structure
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
