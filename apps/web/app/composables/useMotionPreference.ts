import { usePreferredReducedMotion, useStorage } from '@vueuse/core'
import { computed, watchEffect } from 'vue'

export type MotionSetting = 'system' | 'reduced' | 'full'

const STORAGE_KEY = 'cascade:motion'

/**
 * Motion preference: the OS `prefers-reduced-motion` setting, optionally overridden in Cascade.
 *
 * The choice is mirrored to `<html data-motion="reduced|full">` (absent for "system"). The CSS
 * tokens in main.css read that attribute together with the media query, so transition durations
 * and keyframe animations respond without any component-level code. Canvas-driven animation
 * (which CSS cannot reach) reads `reduced` instead.
 *
 * The setting is stored in localStorage under `cascade:motion`; it is a per-device display
 * preference rather than project data.
 */
export function useMotionPreference() {
  const setting = useStorage<MotionSetting>(STORAGE_KEY, 'system', undefined, {
    serializer: {
      read: value => (['system', 'reduced', 'full'].includes(value) ? value as MotionSetting : 'system'),
      write: value => value,
    },
  })
  const systemPreference = usePreferredReducedMotion()
  const reduced = computed(() =>
    setting.value === 'reduced' || (setting.value === 'system' && systemPreference.value === 'reduce'))

  return { setting, reduced }
}

/** Keeps `<html data-motion>` in sync with the stored setting. Call once, from app.vue. */
export function useMotionAttribute(): void {
  const { setting } = useMotionPreference()
  watchEffect(() => {
    if (typeof document === 'undefined') return
    const root = document.documentElement
    if (setting.value === 'system') root.removeAttribute('data-motion')
    else root.setAttribute('data-motion', setting.value)
  })
}
