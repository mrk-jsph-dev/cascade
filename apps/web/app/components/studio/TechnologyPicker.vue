<script setup lang="ts">
import type { TechnologySelection } from '@cascade/model'
import { Check, Search } from '@lucide/vue'
import { computed, ref, useId } from 'vue'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import type { TechnologyValue } from '~/studio/designCommands'
import type { CapabilityChoices } from '~/studio/technologyOptions'

/**
 * Options for one capability, searchable, each with its description. Options the catalog does
 * not support are listed disabled with the catalog's reason. The user can also record that the
 * choice is still open or leave it to the coding agent.
 */
const props = defineProps<{ choices: CapabilityChoices, current?: TechnologySelection, disabled?: boolean }>()
const emit = defineEmits<{ choose: [value: TechnologyValue] }>()
const search = ref('')
const listId = useId()

const options = computed(() => {
  const term = search.value.trim().toLowerCase()
  return props.choices.options.filter(o => !term || `${o.label} ${o.description}`.toLowerCase().includes(term))
})
</script>

<template>
  <div class="grid gap-3">
    <p
      v-if="props.choices.needsLanguage"
      class="rounded-md bg-elevated px-3 py-2 text-sm text-text"
    >
      Choose a language and framework first. The options here depend on it.
    </p>
    <div
      v-else
      class="relative"
    >
      <Search
        class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted"
        aria-hidden="true"
      />
      <Input
        v-model="search"
        class="pl-9"
        :placeholder="`Search ${props.choices.label.toLowerCase()}`"
        :aria-label="`Search ${props.choices.label.toLowerCase()}`"
        :aria-controls="listId"
      />
    </div>
    <ul
      v-if="!props.choices.needsLanguage"
      :id="listId"
      class="grid max-h-[max(18rem,45dvh)] gap-1 overflow-y-auto"
      :aria-label="`${props.choices.label} options`"
    >
      <li
        v-for="option in options"
        :key="option.id"
      >
        <DisabledReason
          v-slot="{ describedBy }"
          :reason="option.disabledReason"
        >
          <button
            type="button"
            class="flex w-full items-start gap-3 rounded-md px-3 py-2 text-left hover:bg-elevated focus-visible:outline-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:hover:bg-transparent"
            :class="props.current?.choice === option.id ? 'bg-mint-soft' : ''"
            :disabled="props.disabled || !!option.disabledReason"
            :aria-pressed="props.current?.choice === option.id"
            :aria-describedby="describedBy"
            :data-option="option.id"
            @click="emit('choose', { choice: option.id })"
          >
            <span class="min-w-0 flex-1">
              <span
                class="block text-sm font-semibold"
                :class="option.disabledReason ? 'text-text-muted' : 'text-text'"
              >{{ option.label }}</span>
              <span class="block text-xs text-text-muted">{{ option.description }}</span>
              <span
                v-if="option.disabledReason"
                class="block text-xs text-text-muted"
                aria-hidden="true"
              >Unavailable: {{ option.disabledReason }}</span>
            </span>
            <Check
              v-if="props.current?.choice === option.id"
              class="mt-0.5 size-4 shrink-0 text-mint"
              aria-label="Current choice"
            />
          </button>
        </DisabledReason>
      </li>
      <li
        v-if="options.length === 0"
        class="px-3 py-2 text-sm text-text-muted"
      >
        No option matches.
      </li>
    </ul>
    <div class="flex flex-wrap gap-2 border-t border-line pt-3">
      <Button
        variant="outline"
        size="sm"
        :disabled="props.disabled || props.current?.decision.status === 'unresolved'"
        @click="emit('choose', 'unresolved')"
      >
        Mark unresolved
      </Button>
      <Button
        variant="outline"
        size="sm"
        :disabled="props.disabled || props.current?.decision.status === 'delegated'"
        @click="emit('choose', 'delegated')"
      >
        Leave to coding agent
      </Button>
      <Button
        v-if="props.current"
        variant="ghost"
        size="sm"
        :disabled="props.disabled"
        @click="emit('choose', 'clear')"
      >
        Clear
      </Button>
    </div>
    <p
      v-if="!props.choices.needsLanguage"
      class="text-xs text-text-muted"
    >
      Options come from Cascade's verified catalog. Compare supported capabilities and constraints before choosing.
    </p>
  </div>
</template>
