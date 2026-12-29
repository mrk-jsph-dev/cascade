import type { InjectionKey, ShallowRef } from 'vue'

/** How far from their place cards are shown for the moment, by canvas id, so that their lines stay with them. */
export type Shifts = ReadonlyMap<string, { x: number, y: number }>
export const SHIFTS: InjectionKey<ShallowRef<Shifts>> = Symbol('shifts')
