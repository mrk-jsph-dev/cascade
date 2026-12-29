import { computed, inject, onScopeDispose, provide, shallowRef, watchEffect, type ComputedRef, type InjectionKey } from 'vue'
import { uprights, withHops, type Upright } from '~/utils/lineHops'

interface LineHops {
  set: (key: object, pieces: Upright[] | undefined) => void
  all: ComputedRef<Upright[]>
}
const LINE_HOPS: InjectionKey<LineHops> = Symbol('line-hops')

/** Provided by a canvas: its lines register here, and each one hops over those it crosses. */
export function provideLineHops(): void {
  const lines = new Map<object, Upright[]>()
  const version = shallowRef(0)
  let counter = 0
  provide(LINE_HOPS, {
    set(key, pieces) {
      if (pieces) lines.set(key, pieces)
      else if (!lines.delete(key)) return
      // Lines write the version and never read it, so one line does not depend on the others here.
      version.value = ++counter
    },
    all: computed(() => {
      void version.value
      return [...lines.values()].flat()
    }),
  })
}

/** `path` as it is drawn. `origin` is where its coordinates start on the canvas; a path that is undefined takes no part. */
export function useLineHops(path: () => string | undefined, origin: () => { x: number, y: number } = () => ({ x: 0, y: 0 })): ComputedRef<string | undefined> {
  const hops = inject(LINE_HOPS, null)
  if (!hops) return computed(path)
  const key = {}
  watchEffect(() => {
    const line = path()
    const { x, y } = origin()
    hops.set(key, line === undefined ? undefined : uprights(line).map(u => ({ x: u.x + x, top: u.top + y, bottom: u.bottom + y })))
  })
  onScopeDispose(() => hops.set(key, undefined))
  return computed(() => {
    const line = path()
    const { x, y } = origin()
    return line === undefined ? undefined : withHops(line, x === 0 && y === 0 ? hops.all.value : hops.all.value.map(u => ({ x: u.x - x, top: u.top - y, bottom: u.bottom - y })))
  })
}
