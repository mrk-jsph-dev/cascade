<script setup lang="ts">
import { ChevronDown, Cloud, Layers } from '@lucide/vue'
import { nextTick, onMounted, ref } from 'vue'
import { Button } from '~/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'

/**
 * What a new project starts with. The Projects page downloads it on the first press of its arrow
 * button; it then takes that button's place (`ready`) and opens, so one press is enough.
 */
const emit = defineEmits<{ ready: [] }>()
const open = ref(false)
onMounted(async () => {
  emit('ready')
  await nextTick()
  open.value = true
})
</script>

<template>
  <DropdownMenu v-model:open="open">
    <DropdownMenuTrigger as-child>
      <Button
        size="lg"
        class="ml-px rounded-l-none px-2.5"
        aria-label="Choose what the new project starts with"
      >
        <ChevronDown aria-hidden="true" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent
      align="end"
      class="w-72"
    >
      <DropdownMenuItem @select="navigateTo('/app/sketch')">
        <Layers aria-hidden="true" />
        <span>Architecture<span class="block text-xs text-text-muted">Services, databases and how they connect</span></span>
      </DropdownMenuItem>
      <DropdownMenuItem @select="navigateTo('/app/sketch?start=cloud')">
        <Cloud aria-hidden="true" />
        <span>Cloud<span class="block text-xs text-text-muted">The cloud services it runs on</span></span>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
