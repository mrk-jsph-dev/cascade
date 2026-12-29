import { inject, nextTick, ref, useTemplateRef, watch } from 'vue'
import { GROUP_NODE_PREFIX, WHOLE_PAGE } from '~/studio/cardIds'
import { renameGroup, updateDocumentInfo } from '~/studio/commands'
import { renamePage } from '~/studio/pageCommands'
import { RENAME_GROUP } from '~/studio/projection'
import { useStudioContext } from './useStudio'

/**
 * Renaming a group in place, on its frame or its card: `start` opens the field, which `ref` names in
 * the template. The card of a whole page has the name of the project, or of the page when there are
 * several, so that is what it changes. Leaving the field in any way keeps what was typed; an empty
 * name keeps the old one.
 */
export function useGroupRename(nodeId: () => string, name: () => string, field: string) {
  const studio = useStudioContext()
  const editing = ref(false)
  const draft = ref('')
  const input = useTemplateRef<HTMLInputElement>(field)

  async function start(): Promise<void> {
    if (!studio.editable.value) return
    draft.value = name()
    editing.value = true
    await nextTick()
    input.value?.focus()
    input.value?.select()
  }

  function finish(event: Event): void {
    if (!editing.value) return
    // A key that ends the typing goes back to the group; a click has already chosen where to go.
    const group = event.type === 'keydown' ? input.value?.closest<HTMLElement>('.vue-flow__node') : undefined
    editing.value = false
    void nextTick(() => group?.focus({ preventScroll: true }))
    const next = draft.value.trim()
    if (!next || next === name()) return
    const groupId = nodeId().slice(GROUP_NODE_PREFIX.length)
    const pages = studio.document.value?.pages ?? []
    studio.execute(groupId !== WHOLE_PAGE
      ? renameGroup(groupId, next)
      : pages.length === 1 ? updateDocumentInfo({ name: next }) : renamePage(studio.pageId.value!, next))
  }

  // F2 with the group selected asks the canvas, which names the group to rename here.
  const request = inject(RENAME_GROUP, null)
  watch(() => request?.value, (groupId) => {
    if (groupId && `${GROUP_NODE_PREFIX}${groupId}` === nodeId()) {
      request!.value = null
      void start()
    }
  }, { immediate: true })

  return { editing, draft, start, finish }
}
