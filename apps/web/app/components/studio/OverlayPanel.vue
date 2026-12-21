<script setup lang="ts">
import { Activity, ChevronRight, Gauge, Info, Lock, Shield } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { useStudioContext } from '~/composables/useStudio'
import { scopeTarget } from '~/studio/designLabels'
import { OVERLAYS, overlayLabel, type OverlayItem, type OverlayView } from '~/studio/overlays'

/**
 * Details of the active quality overlay: every requirement and pattern recorded for its
 * attribute, where it applies, whether it is decided, and the verification criteria to plan for.
 * It reads the document only; edits happen in the Requirements tab or the Quality panel.
 */
const props = defineProps<{ view: OverlayView }>()
const emit = defineEmits<{ close: [], hide: [] }>()
const studio = useStudioContext()

const ICON = { scalability: Gauge, reliability: Shield, observability: Activity, security: Lock } as const
const SUBTITLE = {
  scalability: 'Capacity and scaling intent',
  reliability: 'System and connection requirements',
  observability: 'Telemetry and trace coverage',
  security: 'Trust and access boundaries',
} as const

const verifyTitle = computed(() => OVERLAYS.find(o => o.id === props.view.id)!.verifyTitle)
const TONE_TEXT = { set: 'Decided', open: 'Not decided', delegated: 'Left to the coding agent' } as const

function show(item: OverlayItem): void {
  const target = scopeTarget(item.scope)
  if (target) studio.focus(target)
}
</script>

<template>
  <SidePanel
    :title="overlayLabel(props.view.id)"
    :icon="ICON[props.view.id]"
    closable
    @close="emit('close')"
  >
    <div class="grid gap-4">
      <p class="text-sm text-text-muted">
        {{ SUBTITLE[props.view.id] }}
      </p>
      <ul
        v-if="props.view.items.length > 0"
        class="grid divide-y divide-line"
        aria-label="Overlay items"
      >
        <li
          v-for="item in props.view.items"
          :key="item.key"
        >
          <component
            :is="scopeTarget(item.scope) ? 'button' : 'div'"
            :type="scopeTarget(item.scope) ? 'button' : undefined"
            class="flex w-full items-center gap-3 py-2.5 text-left"
            :class="scopeTarget(item.scope) ? 'rounded-md hover:bg-elevated focus-visible:outline-2 focus-visible:outline-focus' : ''"
            @click="show(item)"
          >
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-semibold text-text">{{ item.scopeName }}</span>
              <span class="block text-xs text-text-muted">{{ item.summary }}</span>
              <span class="mt-1 flex flex-wrap gap-1">
                <DesignChip
                  v-if="item.target"
                  :label="`Target: ${item.target}`"
                  tone="set"
                />
                <DesignChip
                  :label="TONE_TEXT[item.tone]"
                  :tone="item.tone"
                />
              </span>
            </span>
            <ChevronRight
              v-if="scopeTarget(item.scope)"
              class="size-4 shrink-0 text-text-muted"
              aria-hidden="true"
            />
          </component>
        </li>
      </ul>
      <p
        v-else
        class="text-sm text-text-muted"
      >
        No {{ overlayLabel(props.view.id).toLowerCase() }} requirements or patterns are recorded yet. Add them from a component's
        Requirements tab or the Quality panel.
      </p>
      <p
        v-if="props.view.id === 'security' && props.view.boundaries.length === 0"
        class="text-xs text-text-muted"
      >
        Trust boundaries appear once a component's project structure defines its application.
      </p>

      <div class="flex gap-2.5 rounded-lg bg-mint-soft p-3 text-sm">
        <Info
          class="mt-0.5 size-4 shrink-0 text-mint"
          aria-hidden="true"
        />
        <div class="grid gap-1">
          <p class="font-semibold text-mint">
            {{ verifyTitle }}
          </p>
          <ul
            v-if="props.view.verification.length > 0"
            class="list-disc pl-4 text-text"
          >
            <li
              v-for="criterion in props.view.verification"
              :key="criterion"
            >
              {{ criterion }}
            </li>
          </ul>
          <p
            v-else
            class="text-text"
          >
            No verification criteria are recorded for this attribute yet.
          </p>
        </div>
      </div>
      <p class="text-xs text-text-muted">
        Design intent, not measured behavior. Verify it during planning and testing.
      </p>
      <Button
        variant="outline"
        size="sm"
        class="justify-self-start"
        @click="emit('hide')"
      >
        Hide overlay
      </Button>
    </div>
  </SidePanel>
</template>
