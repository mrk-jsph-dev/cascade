<script setup lang="ts">
import { ChevronDown } from '@lucide/vue'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/components/ui/collapsible'

/**
 * Titled group whose body can be collapsed. The trigger is a real button inside a heading, so
 * the section is reachable by heading navigation and toggled with Enter/Space; reka-ui sets
 * aria-expanded and aria-controls on it.
 */
const props = withDefaults(defineProps<{
  title: string
  headingLevel?: 2 | 3 | 4
  /** A small uppercase label, as for the groups of a list; the heading's text is unchanged. */
  eyebrow?: boolean
}>(), { headingLevel: 3, eyebrow: false })

const open = defineModel<boolean>('open', { default: true })
</script>

<template>
  <Collapsible
    v-model:open="open"
    class="group/section"
  >
    <component
      :is="`h${props.headingLevel}`"
      class="flex items-center gap-2"
    >
      <CollapsibleTrigger
        class="flex flex-1 items-center gap-2 rounded-md py-1.5 text-left font-semibold hover:text-mint"
        :class="props.eyebrow ? 'text-2xs tracking-wide text-text-muted uppercase' : 'text-sm text-text'"
      >
        <ChevronDown
          class="text-text-muted transition-transform group-data-[state=closed]/section:-rotate-90"
          :class="props.eyebrow ? 'size-3.5' : 'size-4'"
          aria-hidden="true"
        />
        {{ props.title }}
      </CollapsibleTrigger>
      <slot name="actions" />
    </component>
    <CollapsibleContent class="pt-1 pb-3">
      <slot />
    </CollapsibleContent>
  </Collapsible>
</template>
