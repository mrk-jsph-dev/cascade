import { useMediaQuery } from '@vueuse/core'
import { computed, type ComputedRef } from 'vue'

export type LayoutTier = 'wide' | 'medium' | 'narrow'

/**
 * Responsive tier of the studio layout:
 *   wide   ≥ 1280px  side panels sit beside the center and can be resized
 *   medium ≥ 1024px  side panels are slide-over drawers; full editing
 *   narrow < 1024px  side panels are drawers for workspaces that use the split layout
 * Backed by matchMedia listeners, so it updates on resize and orientation change.
 */
export function useLayoutTier(): ComputedRef<LayoutTier> {
  const wide = useMediaQuery('(min-width: 1280px)')
  const medium = useMediaQuery('(min-width: 1024px)')
  return computed(() => (wide.value ? 'wide' : medium.value ? 'medium' : 'narrow'))
}
