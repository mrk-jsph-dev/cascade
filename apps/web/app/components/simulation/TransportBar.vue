<script setup lang="ts">
import { Pause, Play, SkipBack, SkipForward, Square, StepBack, StepForward } from '@lucide/vue'
import { computed } from 'vue'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import { formatClock } from '~/simulation/format'
import { PLAYBACK_SPEEDS } from '~/simulation/playback'

/**
 * Playback controls of the virtual clock: play/pause, stop, jump to start or end, step to the
 * previous or next event, and speed. The clock shows virtual (simulated) time.
 */
const props = defineProps<{
  cursor: number
  duration: number
  playing: boolean
  running: boolean
  speed: number
  /** Why playback is unavailable (no run yet), if it is. */
  disabledReason?: string
}>()
const emit = defineEmits<{
  play: []
  pause: []
  stop: []
  start: []
  end: []
  step: [direction: 1 | -1]
  speed: [value: number]
}>()

const speedModel = computed({
  get: () => String(props.speed),
  set: (value: string) => emit('speed', Number(value)),
})

const LEGEND = [
  { label: 'Request', class: 'bg-mint' },
  { label: 'Event', class: 'bg-messaging' },
  { label: 'Failure', class: 'bg-failure' },
  { label: 'Recovery', class: 'bg-recovery' },
]
</script>

<template>
  <div
    class="flex flex-wrap items-center gap-2"
    role="toolbar"
    aria-label="Playback"
  >
    <IconButton
      :label="props.playing ? 'Pause' : 'Play'"
      :icon="props.playing ? Pause : Play"
      variant="soft"
      size="icon-lg"
      shortcut="k"
      :disabled-reason="props.disabledReason"
      @click="props.playing ? emit('pause') : emit('play')"
    />
    <IconButton
      :label="props.running ? 'Stop the run' : 'Stop and go to start'"
      :icon="Square"
      size="icon-lg"
      :disabled-reason="props.disabledReason"
      @click="emit('stop')"
    />
    <span
      class="h-6 w-px bg-line"
      aria-hidden="true"
    />
    <div class="flex items-center gap-0.5">
      <IconButton
        label="Go to start"
        :icon="SkipBack"
        size="icon"
        :disabled-reason="props.disabledReason"
        @click="emit('start')"
      />
      <IconButton
        label="Previous event"
        :icon="StepBack"
        size="icon"
        shortcut=","
        :disabled-reason="props.disabledReason"
        @click="emit('step', -1)"
      />
      <IconButton
        label="Next event"
        :icon="StepForward"
        size="icon"
        shortcut="."
        :disabled-reason="props.disabledReason"
        @click="emit('step', 1)"
      />
      <IconButton
        label="Go to end"
        :icon="SkipForward"
        size="icon"
        :disabled-reason="props.disabledReason"
        @click="emit('end')"
      />
    </div>
    <span
      class="h-6 w-px bg-line"
      aria-hidden="true"
    />
    <Select v-model="speedModel">
      <SelectTrigger
        class="h-9 w-20"
        aria-label="Playback speed"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem
          v-for="value in PLAYBACK_SPEEDS"
          :key="value"
          :value="String(value)"
        >
          {{ value }}×
        </SelectItem>
      </SelectContent>
    </Select>
    <p class="ml-2 font-mono text-sm text-text tabular-nums">
      <span class="sr-only">Virtual time </span>
      <time data-testid="lab-clock">{{ formatClock(props.cursor) }}</time>
      <span class="text-text-muted"> / {{ formatClock(props.duration) }}</span>
    </p>
    <ul
      class="ml-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted"
      aria-label="Legend"
    >
      <li
        v-for="item in LEGEND"
        :key="item.label"
        class="flex items-center gap-1.5"
      >
        <span
          class="size-2 rounded-full"
          :class="item.class"
          aria-hidden="true"
        />
        {{ item.label }}
      </li>
    </ul>
  </div>
</template>
