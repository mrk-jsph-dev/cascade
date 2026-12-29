<script setup lang="ts">
import { MAX_PAGES } from '@cascade/model'
import { ChevronDown, Copy, Files, MoveDown, MoveUp, Pencil, Plus, Trash2 } from '@lucide/vue'
import { computed, nextTick, ref } from 'vue'
import { toast } from 'vue-sonner'
import { Button } from '~/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { placesOn } from '~/studio/cards'
import { addPage, renamePage } from '~/studio/pageCommands'
import { deletePage, duplicatePage, movePage } from '~/studio/pageListCommands'

// The dialog's code loads the first time a page is renamed.
const PageRenameDialog = lazyDialog('Rename page', () => import('./PageRenameDialog.vue'))

/**
 * The page shown, and a menu with every page and what can be done with the shown one. Pages are views
 * of the one design: each shows some of its components, cloud services and stages, and its own
 * drawings. It is there only for a project with more than one page. `iconOnly` leaves the name to
 * the button's label, where there is no room for it.
 */
const props = defineProps<{ iconOnly?: boolean }>()
const emit = defineEmits<{ announce: [message: string] }>()
const studio = useStudioContext()
const doc = useStudioDocument()

const pages = computed(() => doc.value.pages)
const active = computed(() => pages.value.find(p => p.id === studio.pageId.value))
const position = computed(() => pages.value.findIndex(p => p.id === active.value?.id))

const editReason = computed(() => (studio.editable.value ? undefined : 'Editing is unavailable here.'))
const addReason = computed(() => editReason.value ?? (pages.value.length >= MAX_PAGES ? `A project can have at most ${MAX_PAGES} pages.` : undefined))
const upReason = computed(() => editReason.value ?? (position.value === 0 ? 'This is the first page.' : undefined))
const downReason = computed(() => editReason.value ?? (position.value === pages.value.length - 1 ? 'This is the last page.' : undefined))

function show(id: string): void {
  studio.showPage(id)
  const page = pages.value.find(p => p.id === id)
  if (page) emit('announce', `Showing page ${page.name}.`)
}

function add(): void {
  const { command, pageId } = addPage()
  if (studio.execute(command)) show(pageId)
}

function duplicate(id: string): void {
  const { command, pageId } = duplicatePage(id)
  if (studio.execute(command)) show(pageId)
}

function move(id: string, by: number): void {
  const to = position.value + by
  if (studio.execute(movePage(id, to))) emit('announce', `Moved page to position ${to + 1} of ${pages.value.length}.`)
}

/** Deletes a page and its drawings; its components, services and stages stay in the project. Undo is offered on the notice too. */
function remove(id: string): void {
  const page = pages.value.find(p => p.id === id)
  if (!page || !studio.execute(deletePage(id))) return
  const message = `Deleted page ${page.name}.${placesOn(page).length > 0 ? ' Its parts stay in the project.' : ''}`
  emit('announce', message)
  toast(message, { action: { label: 'Undo', onClick: () => void studio.travel('undo') } })
  // With one page left this menu goes away, so focus moves to the menu beside it.
  if (pages.value.length === 1) void nextTick(() => focusOn('project-menu'))
}

const focusOn = (testId: string) => globalThis.document.querySelector<HTMLElement>(`[data-testid="${testId}"]`)?.focus()

const renameDialog = ref(false)
/** Stays true after the first opening, so closing the dialog can play out and return focus. */
const renameMounted = ref(false)

function startRename(): void {
  renameMounted.value = true
  renameDialog.value = true
}

function saveName(name: string): void {
  const page = active.value
  if (page && name && name !== page.name && studio.execute(renamePage(page.id, name))) emit('announce', `Renamed page to ${name}.`)
}
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <IconButton
        v-if="props.iconOnly"
        :label="`Page: ${active?.name ?? ''}. Change page`"
        :icon="Files"
        data-testid="page-menu"
      />
      <Button
        v-else
        variant="ghost"
        class="max-w-44 min-w-0 shrink gap-1 px-2 text-sm"
        :aria-label="`Page: ${active?.name ?? ''}. Change page`"
        :title="active?.name"
        data-testid="page-menu"
      >
        <span class="truncate">{{ active?.name }}</span>
        <ChevronDown aria-hidden="true" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent
      align="start"
      side="bottom"
      class="w-64"
    >
      <DropdownMenuLabel class="px-2.5 text-xs font-medium text-text-muted">
        Pages
      </DropdownMenuLabel>
      <DropdownMenuRadioGroup
        :model-value="active?.id"
        @update:model-value="id => show(String(id))"
      >
        <DropdownMenuRadioItem
          v-for="page in pages"
          :key="page.id"
          :value="page.id"
        >
          <span class="truncate">{{ page.name }}</span>
        </DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>
      <DropdownMenuSeparator />
      <DropdownMenuItem
        :disabled="!!addReason"
        @select="add"
      >
        <Plus aria-hidden="true" /> <MenuItemText :reason="addReason">
          Add page
        </MenuItemText>
      </DropdownMenuItem>
      <template v-if="active">
        <DropdownMenuSeparator />
        <DropdownMenuLabel class="px-2.5 text-xs font-medium text-text-muted">
          This page
        </DropdownMenuLabel>
        <DropdownMenuItem
          :disabled="!!editReason"
          @select="startRename"
        >
          <Pencil aria-hidden="true" /> <MenuItemText :reason="editReason">
            Rename page…
          </MenuItemText>
        </DropdownMenuItem>
        <DropdownMenuItem
          :disabled="!!addReason"
          @select="duplicate(active.id)"
        >
          <Copy aria-hidden="true" /> <MenuItemText :reason="addReason">
            Duplicate page
          </MenuItemText>
        </DropdownMenuItem>
        <DropdownMenuItem
          :disabled="!!upReason"
          @select="move(active.id, -1)"
        >
          <MoveUp aria-hidden="true" /> <MenuItemText :reason="upReason">
            Move up
          </MenuItemText>
        </DropdownMenuItem>
        <DropdownMenuItem
          :disabled="!!downReason"
          @select="move(active.id, 1)"
        >
          <MoveDown aria-hidden="true" /> <MenuItemText :reason="downReason">
            Move down
          </MenuItemText>
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          :disabled="!!editReason"
          @select="remove(active.id)"
        >
          <Trash2 aria-hidden="true" /> <MenuItemText :reason="editReason">
            Delete page
          </MenuItemText>
        </DropdownMenuItem>
      </template>
    </DropdownMenuContent>
  </DropdownMenu>

  <PageRenameDialog
    v-if="renameMounted"
    v-model:open="renameDialog"
    :name="active?.name ?? ''"
    @restore-focus="focusOn('page-menu')"
    @rename="saveName"
  />
</template>
