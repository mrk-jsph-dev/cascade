<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { ChangeKind, DesignComparison } from '~/engine/comparison'

/**
 * What differs between two versions, as text: the change is always a word, never only a color. The
 * texts come from the design and are shown as written.
 */
const props = defineProps<{ comparison: DesignComparison }>()

const WORD: Record<ChangeKind, string> = { added: 'Added', removed: 'Removed', changed: 'Changed' }
const LONG_TEXT = 160

/** Long texts shown in full, by their place in the comparison. */
const expanded = ref(new Set<string>())
watch(() => props.comparison, () => {
  expanded.value = new Set()
})
const isLong = (text: string | undefined) => (text?.length ?? 0) > LONG_TEXT
const shown = (key: string, text: string | undefined) => isLong(text) && !expanded.value.has(key) ? `${Array.from(text!).slice(0, LONG_TEXT).join('').trimEnd()}…` : text
function toggle(key: string): void {
  const next = new Set(expanded.value)
  if (!next.delete(key)) next.add(key)
  expanded.value = next
}

const layout = computed(() => {
  const { moved, restyled, reordered } = props.comparison.layout
  return [
    moved > 0 && `${moved} moved or resized`,
    restyled > 0 && `${restyled} with another color or style`,
    reordered > 0 && `${reordered} ${reordered === 1 ? 'list' : 'lists'} in another order`,
  ].filter(Boolean).join(', ')
})
</script>

<template>
  <p
    v-if="props.comparison.identical"
    class="text-sm text-text-muted"
  >
    No changes. Both have the same design.
  </p>
  <div
    v-else
    class="grid gap-5"
  >
    <section
      v-for="(area, a) in props.comparison.areas"
      :key="area.title"
    >
      <h5 class="text-xs font-semibold text-text-muted">
        {{ area.title }}
      </h5>
      <ul class="mt-1 divide-y divide-line">
        <li
          v-for="(item, i) in area.items"
          :key="i"
          class="py-2 text-sm"
        >
          <p class="text-text wrap-anywhere">
            <span class="text-text-muted">{{ WORD[item.change] }} · {{ item.type }}</span>
            {{ ' ' }}
            <span class="font-medium">{{ item.name }}</span>
          </p>
          <ul
            v-if="item.values.length > 0"
            class="mt-1 grid gap-1 border-l border-line pl-3"
          >
            <li
              v-for="(value, v) in item.values"
              :key="v"
              class="text-text wrap-anywhere"
            >
              <span class="text-text-muted">{{ value.label }}{{ value.before === undefined && value.after === undefined ? '' : ':' }}</span>
              {{ ' ' }}
              <template v-if="value.change === 'changed'">
                {{ shown(`${a}-${i}-${v}`, value.before) }}
                <span aria-hidden="true">→</span><span class="sr-only">changed to</span>
                {{ shown(`${a}-${i}-${v}`, value.after) }}
              </template>
              <template v-else>
                {{ WORD[value.change].toLowerCase() }} {{ shown(`${a}-${i}-${v}`, value.after ?? value.before) }}
              </template>
              <button
                v-if="isLong(value.before) || isLong(value.after)"
                type="button"
                class="ml-1 rounded-sm text-mint underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-mint/40 focus-visible:outline-none"
                @click="toggle(`${a}-${i}-${v}`)"
              >
                {{ expanded.has(`${a}-${i}-${v}`) ? 'Show less' : 'Show all' }}<span class="sr-only"> of {{ value.label }}</span>
              </button>
            </li>
          </ul>
        </li>
      </ul>
    </section>
    <section v-if="layout">
      <h5 class="text-xs font-semibold text-text-muted">
        Layout only
      </h5>
      <p class="mt-1 text-sm text-text">
        {{ layout }}
      </p>
    </section>
  </div>
</template>
