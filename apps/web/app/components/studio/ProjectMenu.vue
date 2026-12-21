<script setup lang="ts">
import { ChevronDown, Cloud, Copy, Download, FilePlus2, FolderOpen, Pencil } from '@lucide/vue'
import { Button } from '~/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'

/**
 * The project title, which opens the project's menu. The title stays the page heading: the menu
 * button sits inside the `h1`, and its name is the project name alone, so the heading's name does
 * not change; the button announces itself as opening a menu (`aria-haspopup`). A disabled item
 * shows its reason inside the item, so it is read with the item rather than hidden behind it.
 */
const props = defineProps<{
  name: string
  /** Why Rename is unavailable, if it is. */
  renameReason?: string
  /** Why Duplicate and New project are unavailable, if they are. */
  copyReason?: string
}>()
const emit = defineEmits<{ rename: [], projects: [], create: [], duplicate: [], export: [], delivery: [] }>()

/**
 * Rename moves focus to the project's Name field. While the menu is open its focus scope keeps
 * focus inside, and as it closes it returns focus to its button, so Rename runs only once the menu
 * has finished closing, in place of that return.
 */
let renamePending = false
function rename(): void {
  renamePending = true
}
function onCloseAutoFocus(event: Event): void {
  if (!renamePending) return
  renamePending = false
  event.preventDefault()
  emit('rename')
}
</script>

<template>
  <h1 class="min-w-0">
    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <Button
          variant="ghost"
          size="sm"
          class="max-w-full min-w-0 gap-1 px-2 text-sm font-semibold text-text"
          :title="props.name"
          data-testid="project-menu"
        >
          <span class="truncate">{{ props.name }}</span>
          <ChevronDown
            class="size-3.5 shrink-0 text-text-muted"
            aria-hidden="true"
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        class="w-64"
        @close-auto-focus="onCloseAutoFocus"
      >
        <DropdownMenuItem
          :disabled="!!props.renameReason"
          @select="rename"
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
          data-testid="menu-delivery"
          @select="emit('delivery')"
        >
          <Cloud aria-hidden="true" /> Deployment and pipeline
        </DropdownMenuItem>
        <DropdownMenuItem @select="emit('export')">
          <Download aria-hidden="true" /> Export project
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          :disabled="!!props.copyReason"
          @select="emit('create')"
        >
          <FilePlus2 aria-hidden="true" />
          <span>New project<span
            v-if="props.copyReason"
            class="block text-2xs text-text-muted"
          >{{ props.copyReason }}</span></span>
        </DropdownMenuItem>
        <DropdownMenuItem @select="emit('projects')">
          <FolderOpen aria-hidden="true" /> Local projects
        </DropdownMenuItem>
        <!-- Workspace-wide entries (Settings, help, the scaffold) the page adds after the project's own. -->
        <slot />
      </DropdownMenuContent>
    </DropdownMenu>
  </h1>
</template>
