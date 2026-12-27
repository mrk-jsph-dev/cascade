<script setup lang="ts">
import { ChevronDown, Plus } from '@lucide/vue'
import { nextTick, onMounted, ref } from 'vue'
import NewProjectItems from '~/components/project/NewProjectItems.vue'
import { Button } from '~/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'

/**
 * The New project button with its choices. The Projects page downloads it on the first press of its
 * own New project button; it then takes that button's place (`ready`) and opens, so one press is enough.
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
      <Button size="lg">
        <Plus aria-hidden="true" />
        New project
        <ChevronDown aria-hidden="true" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent
      align="end"
      class="w-72"
    >
      <NewProjectItems />
    </DropdownMenuContent>
  </DropdownMenu>
</template>
