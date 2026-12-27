<script setup lang="ts">
import { ChevronDown, Cloud } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import { CLOUDS, useCloudDesign } from '~/composables/useCloudDesign'

/**
 * The design's cloud, always in view on a cloud page, and the way to change it. An empty page without
 * a cloud offers the clouds in its welcome instead.
 */
const { delivery, cloud, editReason, catalogReason, chooseCloud } = useCloudDesign()
const reason = computed(() => editReason.value ?? catalogReason.value)
const proposed = computed(() => delivery.value.targetDecision.status === 'proposed')
const name = computed(() => CLOUDS.find(c => c.id === delivery.value.target)?.label)
const label = computed(() => (!name.value ? 'Choose a cloud' : proposed.value ? `${name.value} (proposed)` : name.value))
</script>

<template>
  <div v-if="name || delivery.services.length > 0">
    <DisabledReason
      v-slot="{ describedBy }"
      :reason="reason"
    >
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button
            variant="ghost"
            size="sm"
            class="gap-2 float-surface text-text canvas-wide:h-10 canvas-wide:px-4"
            :aria-label="name ? `Main cloud: ${label}` : label"
            :disabled="!!reason"
            :aria-describedby="describedBy"
            data-testid="cloud-switcher"
          >
            <Cloud
              class="text-text-muted"
              aria-hidden="true"
            />
            {{ label }}
            <ChevronDown
              class="text-text-muted"
              aria-hidden="true"
            />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="center"
          class="w-64"
        >
          <DropdownMenuLabel>Main cloud</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            :model-value="proposed ? undefined : cloud?.id"
            @update:model-value="chooseCloud(String($event))"
          >
            <DropdownMenuRadioItem
              v-for="option in CLOUDS"
              :key="option.id"
              :value="option.id"
            >
              {{ option.label }}
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <p
            v-if="delivery.services.length > 0"
            class="px-2 pt-1 pb-1.5 text-xs text-text-muted"
          >
            Services that run a component get a suggested match. The others stay as they are.
          </p>
        </DropdownMenuContent>
      </DropdownMenu>
    </DisabledReason>
  </div>
</template>
