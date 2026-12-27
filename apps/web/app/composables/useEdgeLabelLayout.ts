import { computed, inject, onScopeDispose, provide, shallowRef, watchEffect, type ComputedRef, type InjectionKey, type ShallowRef } from 'vue'
import { placeLabels, type LabelPlacement, type LabelRequest, type Point } from '~/utils/edgeLabel'

interface EdgeLabelLayout {
  requests: Map<string, LabelRequest>
  // Bumped on every change to `requests`. Edges only write it (with a plain counter, never a
  // read), so registering a label does not make any edge's own effect depend on the others.
  version: ShallowRef<number>
  next: () => void
  placements: ComputedRef<Map<string, LabelPlacement>>
}

const EDGE_LABEL_LAYOUT: InjectionKey<EdgeLabelLayout> = Symbol('edge-label-layout')

/**
 * Provided by a canvas: its connections register their labels here, and every label is placed
 * against all the others, so two pills never sit on top of each other. Requests are placed in id
 * order, which keeps the result independent of render order.
 */
export function provideEdgeLabelLayout(): void {
  const requests = new Map<string, LabelRequest>()
  const version = shallowRef(0)
  let counter = 0
  const placements = computed(() => {
    void version.value
    return placeLabels([...requests.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)))
  })
  const next = (): void => {
    counter += 1
    version.value = counter
  }
  provide(EDGE_LABEL_LAYOUT, { requests, version, next, placements })
}

/**
 * Where this connection's label goes. Inside a canvas that provides the layout, the label is
 * placed against every other label; elsewhere it sits on its own best candidate.
 */
export function useEdgeLabel(id: () => string, text: () => string, candidates: () => Point[]): ComputedRef<LabelPlacement> {
  const own = computed(() => ({ point: candidates()[0] ?? { x: 0, y: 0 }, hidden: false }))
  const layout = inject(EDGE_LABEL_LAYOUT, null)
  if (!layout) return own
  let registered: string | undefined
  watchEffect(() => {
    const key = id()
    if (registered !== undefined && registered !== key) layout.requests.delete(registered)
    registered = key
    // A connection without a label takes no room from the others.
    if (text()) layout.requests.set(key, { id: key, text: text(), candidates: candidates() })
    else layout.requests.delete(key)
    layout.next()
  })
  onScopeDispose(() => {
    if (registered === undefined) return
    layout.requests.delete(registered)
    layout.next()
  })
  return computed(() => layout.placements.value.get(id()) ?? own.value)
}
