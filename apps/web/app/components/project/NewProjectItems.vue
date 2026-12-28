<script setup lang="ts">
import { Cloud, GitBranch, Layers, LayoutTemplate } from '@lucide/vue'
import { DropdownMenuItem } from '~/components/ui/dropdown-menu'

// What a new project can start with, as the items of any menu that offers one. `compact` leaves out
// what each one is, for a menu that is already long.
const props = defineProps<{ compact?: boolean }>()
const STARTS = [
  { icon: Layers, label: 'Architecture', hint: 'Services, databases and how they connect', to: '/app/sketch' },
  { icon: Cloud, label: 'Cloud', hint: 'The cloud services it runs on', to: '/app/sketch?start=cloud' },
  { icon: GitBranch, label: 'Pipeline', hint: 'How it is built, tested and deployed', to: '/app/sketch?start=pipeline' },
  { icon: LayoutTemplate, label: 'From a template', hint: 'A copy of a ready-made design', to: '/templates' },
]
</script>

<template>
  <DropdownMenuItem
    v-for="start in STARTS"
    :key="start.to"
    @select="navigateTo(start.to)"
  >
    <component
      :is="start.icon"
      aria-hidden="true"
    />
    <span>{{ start.label }}<span
      v-if="!props.compact"
      class="block text-xs text-text-muted"
    >{{ start.hint }}</span></span>
  </DropdownMenuItem>
</template>
