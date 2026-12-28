<script setup lang="ts">
import { Blocks, Check, ChevronDown, Cloud, Copy, Download, FilePlus2, FolderOpen, GitBranch, History, Link, Pencil } from '@lucide/vue'
import { nextTick, ref, useId, useTemplateRef, type Component } from 'vue'
import NewProjectItems from '~/components/project/NewProjectItems.vue'
import { Button } from '~/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import { AREA_LABEL, type DesignArea } from '~/studio/designArea'
import { displayName } from '~/studio/fieldRules'

/**
 * The project title and the project's menu. The title is the page heading and, when the project
 * can be renamed, a button that turns it into a text field in place: Enter or leaving the field
 * saves, Escape restores the name. The heading's name stays the project name alone; the button's
 * purpose is its accessible description. The menu opens from the chevron beside the title, outside
 * the heading, and its Rename item starts the same in-place edit. A disabled item shows its reason
 * inside the item, so it is read with the item rather than hidden behind it.
 */
const props = defineProps<{
  name: string
  /** Why Rename is unavailable, if it is. */
  renameReason?: string
  /** Why Duplicate and New project are unavailable, if they are. */
  copyReason?: string
  /** Why Version history is unavailable, if it is. */
  historyReason?: string
  /** The designs a project can hold: whether this one has each, which is on screen, and why one cannot be opened. */
  designs: ReadonlyArray<{ area: DesignArea, added: boolean, shown: boolean, reason?: string }>
}>()
const emit = defineEmits<{ rename: [name: string], projects: [], duplicate: [], export: [], share: [], design: [area: DesignArea], history: [] }>()

const DESIGN_ICON: Record<DesignArea, Component> = { architecture: Blocks, cloud: Cloud, pipeline: GitBranch }

const hintId = useId()
const errorId = useId()
const editing = ref(false)
const draft = ref('')
const error = ref<string | null>(null)
const input = useTemplateRef<HTMLInputElement>('input')
const title = useTemplateRef<HTMLButtonElement>('title')

async function startEditing(): Promise<void> {
  if (props.renameReason) return
  draft.value = props.name
  error.value = null
  editing.value = true
  await nextTick()
  input.value?.focus()
  input.value?.select()
}

/** Leaves the field; focus returns to the title when the field had it, so the keyboard keeps its place. */
async function stopEditing(): Promise<void> {
  const hadFocus = globalThis.document.activeElement === input.value
  editing.value = false
  error.value = null
  if (!hadFocus) return
  await nextTick()
  title.value?.focus()
}

function save(): void {
  if (!editing.value) return
  const value = draft.value.trim()
  // An unchanged or emptied name just ends the edit; only a real change is a command.
  if (value === '' || value === props.name) {
    void stopEditing()
    return
  }
  error.value = displayName(value)
  if (error.value) return
  emit('rename', value)
  void stopEditing()
}

function onBlur(): void {
  // A name that cannot be saved is restored rather than kept, so leaving never strands an error.
  if (!editing.value) return
  const value = draft.value.trim()
  if (value !== '' && value !== props.name && displayName(value) === null) emit('rename', value)
  editing.value = false
  error.value = null
}

/**
 * The Rename item starts the in-place edit. While the menu is open its focus scope keeps focus
 * inside, and as it closes it returns focus to its button, so the edit starts only once the menu
 * has finished closing, in place of that return.
 */
let renamePending = false
function onCloseAutoFocus(event: Event): void {
  if (!renamePending) return
  renamePending = false
  event.preventDefault()
  void startEditing()
}
</script>

<template>
  <div class="flex min-w-0 items-center">
    <h1 class="relative min-w-0">
      <template v-if="editing">
        <input
          ref="input"
          v-model="draft"
          type="text"
          class="h-8 w-60 max-w-full min-w-0 rounded-md border border-control-border bg-panel px-2 text-sm font-semibold text-text outline-none focus-visible:ring-2 focus-visible:ring-mint/40"
          aria-label="Project name"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="error ? errorId : undefined"
          data-testid="project-name-input"
          @keydown.enter.prevent="save"
          @keydown.escape.prevent.stop="stopEditing"
          @blur="onBlur"
        >
        <span
          v-if="error"
          :id="errorId"
          class="absolute top-full left-0 z-30 mt-1 rounded-md bg-panel px-2 py-1 text-2xs whitespace-nowrap text-failure float-surface"
          role="alert"
        >{{ error }}</span>
      </template>
      <button
        v-else-if="!props.renameReason"
        ref="title"
        type="button"
        class="block h-8 max-w-full min-w-0 truncate rounded-md px-2 text-left text-sm font-semibold text-text hover:bg-elevated"
        :title="`${props.name}: click to rename`"
        :aria-describedby="hintId"
        data-testid="project-name"
        @click="startEditing"
      >
        {{ props.name }}
      </button>
      <span
        v-else
        class="block truncate px-2 text-sm font-semibold text-text"
        :title="props.name"
      >{{ props.name }}</span>
    </h1>
    <span
      :id="hintId"
      class="sr-only"
    >Rename the project</span>
    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <Button
          variant="ghost"
          size="icon-sm"
          class="shrink-0 text-text-muted"
          aria-label="Project menu"
          title="Project menu"
          data-testid="project-menu"
        >
          <ChevronDown
            class="size-4"
            aria-hidden="true"
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        class="w-64"
        @close-auto-focus="onCloseAutoFocus"
      >
        <DropdownMenuLabel class="px-2.5 text-xs font-medium text-text-muted">
          This project
        </DropdownMenuLabel>
        <DropdownMenuItem
          :disabled="!!props.renameReason"
          @select="renamePending = true"
        >
          <Pencil aria-hidden="true" />
          <span>Rename<span
            v-if="props.renameReason"
            class="block text-2xs text-text-muted"
          >{{ props.renameReason }}</span></span>
        </DropdownMenuItem>
        <DropdownMenuItem
          :disabled="!!props.copyReason"
          @select="emit('duplicate')"
        >
          <Copy aria-hidden="true" />
          <span>Duplicate<span
            v-if="props.copyReason"
            class="block text-2xs text-text-muted"
          >{{ props.copyReason }}</span></span>
        </DropdownMenuItem>
        <DropdownMenuItem
          :disabled="!!props.historyReason"
          @select="emit('history')"
        >
          <History aria-hidden="true" />
          <span>Version history<span
            v-if="props.historyReason"
            class="block text-2xs text-text-muted"
          >{{ props.historyReason }}</span></span>
        </DropdownMenuItem>
        <DropdownMenuItem @select="emit('share')">
          <Link aria-hidden="true" /> Share link
        </DropdownMenuItem>
        <DropdownMenuItem @select="emit('export')">
          <Download aria-hidden="true" /> Export project
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel class="px-2.5 text-xs font-medium text-text-muted">
            Designs in this project
          </DropdownMenuLabel>
          <DropdownMenuItem
            v-for="design in props.designs"
            :key="design.area"
            :disabled="!!design.reason"
            :aria-current="design.shown ? 'page' : undefined"
            :data-testid="`menu-${design.area}`"
            @select="emit('design', design.area)"
          >
            <component
              :is="DESIGN_ICON[design.area]"
              aria-hidden="true"
            />
            <span class="min-w-0 flex-1">{{ design.added ? AREA_LABEL[design.area] : `Add ${AREA_LABEL[design.area].toLowerCase()}` }}<span
              v-if="design.reason"
              class="block text-2xs text-text-muted"
            >{{ design.reason }}</span></span>
            <Check
              v-if="design.shown"
              class="ml-auto text-mint"
              aria-hidden="true"
            />
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          v-if="props.copyReason"
          disabled
        >
          <FilePlus2 aria-hidden="true" />
          <span>New project<span class="block text-2xs text-text-muted">{{ props.copyReason }}</span></span>
        </DropdownMenuItem>
        <DropdownMenuGroup v-else>
          <DropdownMenuLabel class="px-2.5 text-xs font-medium text-text-muted">
            New project
          </DropdownMenuLabel>
          <NewProjectItems compact />
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel class="px-2.5 text-xs font-medium text-text-muted">
          App
        </DropdownMenuLabel>
        <DropdownMenuItem @select="emit('projects')">
          <FolderOpen aria-hidden="true" /> Local projects
        </DropdownMenuItem>
        <!-- Workspace-wide entries (Settings, help) the page adds after the project's own. -->
        <slot />
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
</template>
