<script setup lang="ts">
import { MAX_PAGES, type PageKind } from '@cascade/model'
import { ChevronDown, Cloud, Copy, Files, FileText, GitBranch, LayoutGrid, MoreHorizontal, MoveLeft, MoveRight, Pencil, Plus, Trash2 } from '@lucide/vue'
import { computed, nextTick, ref, shallowRef } from 'vue'
import { toast } from 'vue-sonner'
import { Button } from '~/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { addPage, deletePage, duplicatePage, movePage, renamePage } from '~/studio/pageCommands'

// Only narrow screens rename in a dialog, so its code loads the first time one is opened.
const PageRenameDialog = lazyDialog('Rename page', () => import('./PageRenameDialog.vue'))

/**
 * The project's pages, along the bottom of the canvas. Pages are views of the one architecture:
 * each shows some of its components (and its own shapes and notes), a cloud page shows its cloud
 * services, a pipeline page its stages, and a planning page shows shapes and notes only. Tabs follow the tabs pattern: one tab stop, arrow keys, Home and End move
 * between pages and show them. Double-click (or F2 on a tab) renames; a tab can be dragged to
 * reorder, or moved from its menu. `compact` shows a single page menu instead, for narrow screens.
 */
const props = defineProps<{ compact: boolean, controls: string, iconOnly?: boolean }>()
const emit = defineEmits<{ announce: [message: string] }>()
const studio = useStudioContext()
const doc = useStudioDocument()

const pages = computed(() => doc.value.pages)
const activeId = computed(() => studio.pageId.value)
const editReason = computed(() => (studio.editable.value ? undefined : 'Editing is unavailable here.'))
const addReason = computed(() => editReason.value ?? (pages.value.length >= MAX_PAGES ? `A project can have at most ${MAX_PAGES} pages.` : undefined))

const deleteReason = computed(() => editReason.value ?? (pages.value.length === 1 ? 'A project keeps at least one page.' : undefined))

const tabs = ref<HTMLElement[]>([])
/** Named beside the page, for the kinds that are not the architecture. */
const KIND_NAME: Partial<Record<PageKind, string>> = { planning: 'Planning', cloud: 'Cloud', pipeline: 'Pipeline' }

/**
 * Tabs shrink to an ellipsis (each keeps at least 56 px) before the strip scrolls, so a name is
 * shortened, never cut mid-word at the strip's edge; the full name stays in the tab's text (its
 * accessible name) and its tooltip. Past that minimum the strip scrolls, and the shown tab is
 * scrolled into view.
 */
async function show(id: string, focus = false): Promise<void> {
  studio.showPage(id)
  const page = pages.value.find(p => p.id === id)
  if (page) emit('announce', `Showing page ${page.name}.`)
  await nextTick()
  const tab = tabs.value.find(tab => tab.dataset.pageId === id)
  tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  if (focus) tab?.focus()
}

function onKeydown(event: KeyboardEvent, index: number): void {
  const last = pages.value.length - 1
  const target = event.key === 'ArrowRight'
    ? (index === last ? 0 : index + 1)
    : event.key === 'ArrowLeft'
      ? (index === 0 ? last : index - 1)
      : event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? last
          : undefined
  if (target !== undefined) {
    event.preventDefault()
    void show(pages.value[target]!.id, true)
    return
  }
  if (event.key === 'F2') {
    event.preventDefault()
    void startRename(pages.value[index]!.id)
  }
}

// --- Rename in place ---------------------------------------------------------------------------
const renaming = shallowRef<string | null>(null)
const draftName = ref('')
const renameInput = ref<HTMLInputElement[]>([])

async function startRename(id: string): Promise<void> {
  if (editReason.value) return
  const page = pages.value.find(p => p.id === id)
  if (!page) return
  draftName.value = page.name
  renaming.value = id
  await nextTick()
  renameInput.value[0]?.focus()
  renameInput.value[0]?.select()
}

function finishRename(commit: boolean): void {
  const id = renaming.value
  if (!id) return
  renaming.value = null
  const name = draftName.value.trim().slice(0, 80)
  if (commit && name && name !== pages.value.find(p => p.id === id)?.name) {
    if (studio.execute(renamePage(id, name))) emit('announce', `Renamed page to ${name}.`)
  }
  void nextTick(() => tabs.value.find(tab => tab.dataset.pageId === id)?.focus())
}

// --- Page actions ------------------------------------------------------------------------------
function add(kind: PageKind): void {
  const { command, pageId } = addPage(kind)
  if (!studio.execute(command)) return
  void show(pageId, !props.compact)
}

function duplicate(id: string): void {
  const { command, pageId } = duplicatePage(id)
  if (studio.execute(command)) void show(pageId, !props.compact)
}

function move(id: string, by: number): void {
  const index = pages.value.findIndex(p => p.id === id)
  if (studio.execute(movePage(id, index + by))) {
    emit('announce', `Moved page to position ${index + by + 1} of ${pages.value.length}.`)
    void nextTick(() => tabs.value.find(tab => tab.dataset.pageId === id)?.focus())
  }
}

/** Deletes a page; its components stay in the project. Undo is offered on the notice too. */
function remove(id: string): void {
  const page = pages.value.find(p => p.id === id)
  if (!page || !studio.execute(deletePage(id))) return
  const message = `Deleted page ${page.name}. Its ${page.kind === 'cloud' ? 'services' : page.kind === 'pipeline' ? 'stages' : 'components'} stay in the project.`
  emit('announce', message)
  toast(message, { action: { label: 'Undo', onClick: () => void studio.travel('undo') } })
}

// --- Add page menu -----------------------------------------------------------------------------
const addMenu = ref(false)
let openedByPress = false

/**
 * The menu opens when a mouse button goes down, not on the click. The strip is still being laid out
 * just after a page was added, so the button can move between press and release; the browser then
 * sends the click to a shared ancestor and the button never sees it. Cancelling the event keeps the
 * following mousedown from moving focus back out of the menu. Touch and keyboard keep the trigger's
 * own handling.
 */
function onAddPress(event: PointerEvent): void {
  openedByPress = false
  if (event.pointerType !== 'mouse' || event.button !== 0 || event.ctrlKey || addReason.value || addMenu.value) return
  event.preventDefault()
  openedByPress = true
  addMenu.value = true
}

/** The click that ends that press must not reach the trigger, which would close the menu again. */
function onAddClick(event: MouseEvent): void {
  if (openedByPress && event.detail > 0) event.stopPropagation()
  openedByPress = false
}

// --- Drag to reorder ---------------------------------------------------------------------------
const PAGE_DRAG_TYPE = 'application/x-cascade-page'
const dropBefore = shallowRef<number | null>(null)

function onDragStart(event: DragEvent, id: string): void {
  if (editReason.value || !event.dataTransfer) return
  event.dataTransfer.setData(PAGE_DRAG_TYPE, id)
  event.dataTransfer.effectAllowed = 'move'
}

function onDragOver(event: DragEvent, index: number): void {
  if (!event.dataTransfer?.types.includes(PAGE_DRAG_TYPE)) return
  event.preventDefault()
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  dropBefore.value = event.clientX < rect.left + rect.width / 2 ? index : index + 1
}

function onDrop(event: DragEvent): void {
  const id = event.dataTransfer?.getData(PAGE_DRAG_TYPE)
  const before = dropBefore.value
  dropBefore.value = null
  if (!id || before === null) return
  event.preventDefault()
  const from = pages.value.findIndex(p => p.id === id)
  const to = before > from ? before - 1 : before
  if (to !== from && studio.execute(movePage(id, to))) emit('announce', `Moved page to position ${to + 1} of ${pages.value.length}.`)
}

const activePage = computed(() => pages.value.find(p => p.id === activeId.value))

/** On narrow screens the name is edited in a small dialog rather than on a tab. */
const renameDialog = ref(false)
/** Stays true after the first opening, so closing the dialog can play out and return focus. */
const renameMounted = ref(false)

function startRenameCompact(): void {
  renameMounted.value = true
  renameDialog.value = true
}

/** The menu entry that opened the dialog is gone by then, so focus goes to the menu's button. */
function focusPageMenu(): void {
  globalThis.document.querySelector<HTMLElement>('[data-testid="page-menu"]')?.focus()
}

function saveCompactName(name: string): void {
  const page = activePage.value
  if (page && name && name !== page.name && studio.execute(renamePage(page.id, name))) emit('announce', `Renamed page to ${name}.`)
}
</script>

<template>
  <!-- Narrow screens: one menu with every page and the page actions. -->
  <DropdownMenu v-if="props.compact">
    <DropdownMenuTrigger as-child>
      <!-- On a phone the bottom row has room for an icon only; the name is in its label. -->
      <IconButton
        v-if="props.iconOnly"
        :label="`Page: ${activePage?.name ?? ''}. Change page`"
        :icon="Files"
        data-testid="page-menu"
      />
      <Button
        v-else
        variant="ghost"
        size="sm"
        class="max-w-40 gap-1"
        :aria-label="`Page: ${activePage?.name ?? ''}. Change page`"
        data-testid="page-menu"
      >
        <span class="truncate">{{ activePage?.name }}</span>
        <ChevronDown aria-hidden="true" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent
      align="center"
      side="top"
      class="w-64"
    >
      <DropdownMenuLabel>Pages</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        :model-value="activeId"
        @update:model-value="id => show(String(id))"
      >
        <DropdownMenuRadioItem
          v-for="page in pages"
          :key="page.id"
          :value="page.id"
        >
          <span class="truncate">{{ page.name }}</span>
          <span
            v-if="KIND_NAME[page.kind]"
            class="ml-auto text-2xs text-text-muted"
          >{{ KIND_NAME[page.kind] }}</span>
        </DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>
      <DropdownMenuSeparator />
      <DropdownMenuItem
        :disabled="!!addReason"
        @select="add('architecture')"
      >
        <LayoutGrid aria-hidden="true" /> <MenuItemText :reason="addReason">
          Add page
        </MenuItemText>
      </DropdownMenuItem>
      <DropdownMenuItem
        :disabled="!!addReason"
        @select="add('planning')"
      >
        <FileText aria-hidden="true" /> <MenuItemText :reason="addReason">
          Add planning page
        </MenuItemText>
      </DropdownMenuItem>
      <DropdownMenuItem
        :disabled="!!addReason"
        @select="add('cloud')"
      >
        <Cloud aria-hidden="true" /> <MenuItemText :reason="addReason">
          Add cloud page
        </MenuItemText>
      </DropdownMenuItem>
      <DropdownMenuItem
        :disabled="!!addReason"
        @select="add('pipeline')"
      >
        <GitBranch aria-hidden="true" /> <MenuItemText :reason="addReason">
          Add pipeline page
        </MenuItemText>
      </DropdownMenuItem>
      <template v-if="activePage">
        <DropdownMenuItem
          :disabled="!!editReason"
          @select="startRenameCompact"
        >
          <Pencil aria-hidden="true" /> <MenuItemText :reason="editReason">
            Rename page…
          </MenuItemText>
        </DropdownMenuItem>
        <DropdownMenuItem
          :disabled="!!addReason"
          @select="duplicate(activePage.id)"
        >
          <Copy aria-hidden="true" /> <MenuItemText :reason="addReason">
            Duplicate page
          </MenuItemText>
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          :disabled="!!deleteReason"
          @select="remove(activePage.id)"
        >
          <Trash2 aria-hidden="true" /> <MenuItemText :reason="deleteReason">
            Delete page
          </MenuItemText>
        </DropdownMenuItem>
      </template>
    </DropdownMenuContent>
  </DropdownMenu>

  <div
    v-else
    class="flex min-w-0 items-center gap-0.5"
  >
    <div
      role="tablist"
      aria-label="Pages"
      class="page-tabs relative flex min-w-0 items-center gap-0.5 overflow-x-auto"
      @drop="onDrop"
      @dragleave.self="dropBefore = null"
    >
      <template
        v-for="(page, index) in pages"
        :key="page.id"
      >
        <span
          v-if="dropBefore === index"
          class="h-6 w-0.5 shrink-0 rounded-full bg-mint"
          aria-hidden="true"
        />
        <input
          v-if="renaming === page.id"
          ref="renameInput"
          v-model="draftName"
          maxlength="80"
          aria-label="Page name"
          class="h-8 w-36 shrink-0 rounded-md border border-control-border bg-panel px-2 text-sm text-text"
          @blur="finishRename(true)"
          @keydown.enter.prevent="finishRename(true)"
          @keydown.escape.stop.prevent="finishRename(false)"
        >
        <button
          v-else
          ref="tabs"
          type="button"
          role="tab"
          :data-page-id="page.id"
          :aria-label="KIND_NAME[page.kind] ? `${page.name}, ${KIND_NAME[page.kind]!.toLowerCase()} page` : undefined"
          :aria-selected="page.id === activeId"
          :aria-controls="props.controls"
          :tabindex="page.id === activeId ? 0 : -1"
          :draggable="!editReason"
          :title="page.name"
          class="page-tab flex h-8 max-w-44 min-w-14 shrink items-center gap-1.5 rounded-md px-2.5 text-sm"
          :class="page.id === activeId ? 'bg-elevated font-semibold text-text' : 'text-text-muted hover:bg-elevated/60 hover:text-text'"
          @click="show(page.id)"
          @dblclick="startRename(page.id)"
          @keydown="onKeydown($event, index)"
          @dragstart="onDragStart($event, page.id)"
          @dragover="onDragOver($event, index)"
          @dragend="dropBefore = null"
        >
          <component
            :is="page.kind === 'cloud' ? Cloud : page.kind === 'pipeline' ? GitBranch : FileText"
            v-if="KIND_NAME[page.kind]"
            class="size-3.5 shrink-0"
            aria-hidden="true"
          />
          <span class="truncate">{{ page.name }}</span>
        </button>
      </template>
      <span
        v-if="dropBefore === pages.length"
        class="h-6 w-0.5 shrink-0 rounded-full bg-mint"
        aria-hidden="true"
      />
    </div>
    <DropdownMenu v-if="activePage">
      <DropdownMenuTrigger as-child>
        <IconButton
          :label="`Actions for page ${activePage.name}`"
          :icon="MoreHorizontal"
          size="icon-sm"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="center"
        side="top"
        class="w-56"
      >
        <DropdownMenuItem
          :disabled="!!editReason"
          @select="startRename(activePage.id)"
        >
          <Pencil aria-hidden="true" /> <MenuItemText :reason="editReason">
            Rename
          </MenuItemText>
        </DropdownMenuItem>
        <DropdownMenuItem
          :disabled="!!addReason"
          @select="duplicate(activePage.id)"
        >
          <Copy aria-hidden="true" /> <MenuItemText :reason="addReason">
            Duplicate
          </MenuItemText>
        </DropdownMenuItem>
        <DropdownMenuItem
          :disabled="!!editReason || pages[0]?.id === activePage.id"
          @select="move(activePage.id, -1)"
        >
          <MoveLeft aria-hidden="true" /> <MenuItemText :reason="editReason ?? (pages[0]?.id === activePage.id ? 'This is the first page.' : undefined)">
            Move left
          </MenuItemText>
        </DropdownMenuItem>
        <DropdownMenuItem
          :disabled="!!editReason || pages.at(-1)?.id === activePage.id"
          @select="move(activePage.id, 1)"
        >
          <MoveRight aria-hidden="true" /> <MenuItemText :reason="editReason ?? (pages.at(-1)?.id === activePage.id ? 'This is the last page.' : undefined)">
            Move right
          </MenuItemText>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          :disabled="!!deleteReason"
          @select="remove(activePage.id)"
        >
          <Trash2 aria-hidden="true" /> <MenuItemText :reason="deleteReason">
            Delete page
          </MenuItemText>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <DropdownMenu v-model:open="addMenu">
      <span
        class="contents"
        @pointerdown.capture="onAddPress"
        @click.capture="onAddClick"
      >
        <DropdownMenuTrigger as-child>
          <IconButton
            label="Add page"
            :icon="Plus"
            size="icon-sm"
            :disabled-reason="addReason"
            :hide-tooltip="addMenu"
          />
        </DropdownMenuTrigger>
      </span>
      <DropdownMenuContent
        align="center"
        side="top"
        class="w-56"
      >
        <DropdownMenuItem @select="add('architecture')">
          <LayoutGrid aria-hidden="true" /> Architecture page
        </DropdownMenuItem>
        <DropdownMenuItem @select="add('planning')">
          <FileText aria-hidden="true" /> Planning page
        </DropdownMenuItem>
        <DropdownMenuItem @select="add('cloud')">
          <Cloud aria-hidden="true" /> Cloud page
        </DropdownMenuItem>
        <DropdownMenuItem @select="add('pipeline')">
          <GitBranch aria-hidden="true" /> Pipeline page
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>

  <PageRenameDialog
    v-if="props.compact && renameMounted"
    v-model:open="renameDialog"
    :name="activePage?.name ?? ''"
    @restore-focus="focusPageMenu"
    @rename="saveCompactName"
  />
</template>

<style scoped>
.page-tabs {
  scrollbar-width: none;
}

.page-tab:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 1px;
}
</style>
