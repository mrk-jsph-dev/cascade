import { computed, shallowRef } from 'vue'

/**
 * The options of a select, unchanged for as long as its list is open. The select takes whatever is
 * under the pointer when the button is let go, so an option that arrived in the meantime (with the
 * catalog, for example) would push the others down and be chosen in place of the one aimed at.
 */
export function useSteadyOptions<Option>(options: () => readonly Option[]) {
  const opened = shallowRef<readonly Option[] | null>(null)
  return {
    listed: computed(() => opened.value ?? options()),
    onOpen: (open: boolean) => { opened.value = open ? options() : null },
  }
}
