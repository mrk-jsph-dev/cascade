<script setup lang="ts">
import { AppWindow, Box, Cloud, Database, Rocket } from '@lucide/vue'
import { computed, useId, type Component } from 'vue'
import { describeExample, EXAMPLE_BOXES, EXAMPLE_LINES, EXAMPLE_NOTE, EXAMPLE_SIZE, type ExampleIcon, type ExampleLayout, type ExampleStep } from '~/landing/example'

/**
 * The home page's example as one SVG, at one of its three moments. Its view box scales it to the
 * space it has, so it needs no measuring and is part of the prerendered page.
 */
const props = defineProps<{ step: ExampleStep, layout: ExampleLayout }>()

const size = computed(() => EXAMPLE_SIZE[props.layout])
const typed = computed(() => props.step !== 'draw')
const arrow = useId()
const ICON: Record<ExampleIcon, Component> = { web: AppWindow, service: Box, database: Database, cloud: Cloud, deploy: Rocket }
const TONE = {
  neutral: { text: 'text-text-muted', soft: 'fill-elevated' },
  compute: { text: 'text-mint', soft: 'fill-mint-soft' },
  storage: { text: 'text-storage', soft: 'fill-storage/10' },
  messaging: { text: 'text-messaging', soft: 'fill-messaging/10' },
}
/** About 6.3 px a character at 11 px semibold, plus its padding: enough for the chip's outline. */
const chipWidth = (text: string) => text.length * 6.1 + 16
/** A chip stays inside the picture when its box is near an edge. */
const chipX = (centre: number, text: string) => Math.min(Math.max(centre - chipWidth(text) / 2, 4), size.value.width - chipWidth(text) - 4)
</script>

<template>
  <svg
    :viewBox="`0 0 ${size.width} ${size.height}`"
    role="img"
    :aria-label="describeExample(props.step)"
    class="size-full"
    :data-step="props.step"
  >
    <defs>
      <marker
        :id="arrow"
        viewBox="0 0 8 8"
        refX="7"
        refY="4"
        markerWidth="7"
        markerHeight="7"
        orient="auto"
      >
        <path
          d="M0 0 8 4 0 8z"
          class="fill-text-muted"
        />
      </marker>
    </defs>
    <path
      v-for="line in EXAMPLE_LINES"
      :key="line.id"
      :d="line[props.layout].path"
      fill="none"
      class="stroke-text-muted"
      stroke-width="1.5"
      stroke-linejoin="round"
      :stroke-dasharray="typed && line.dashed ? '5 4' : undefined"
      :marker-end="`url(#${arrow})`"
    />
    <g :transform="`translate(${EXAMPLE_NOTE[props.layout].x} ${EXAMPLE_NOTE[props.layout].y})`">
      <rect
        width="148"
        height="56"
        rx="4"
        class="fill-decision-soft stroke-decision-line"
      />
      <text
        x="12"
        y="24"
        class="fill-decision text-sm font-medium"
      ><tspan
        v-for="(text, index) in EXAMPLE_NOTE.text"
        :key="text"
        x="12"
        :dy="index ? 18 : 0"
      >{{ text }}</tspan></text>
    </g>
    <g
      v-for="box in EXAMPLE_BOXES"
      :key="box.id"
      :transform="`translate(${box[props.layout].x} ${box[props.layout].y})`"
    >
      <rect
        :width="size.box.width"
        :height="size.box.height"
        :rx="typed && box.type ? 8 : 6"
        class="fill-node stroke-control-border"
        stroke-width="1.5"
      />
      <template v-if="typed && box.type">
        <rect
          x="10"
          :y="size.box.height / 2 - 15"
          width="30"
          height="30"
          rx="6"
          :class="TONE[box.type.tone].soft"
        />
        <component
          :is="ICON[box.type.icon]"
          x="16"
          :y="size.box.height / 2 - 9"
          width="18"
          height="18"
          :class="TONE[box.type.tone].text"
        />
        <text
          x="48"
          :y="size.box.height / 2 - 3"
          class="fill-text font-semibold"
          :class="props.layout === 'narrow' ? 'text-[13px]' : 'text-sm'"
        >{{ box.name }}</text>
        <text
          x="48"
          :y="size.box.height / 2 + 14"
          class="fill-text-muted text-xs"
        >{{ box.type.label }}</text>
      </template>
      <text
        v-else
        :x="size.box.width / 2"
        :y="size.box.height / 2 + 5"
        text-anchor="middle"
        class="fill-text text-sm font-medium"
      >{{ box.name }}</text>
    </g>
    <template v-if="typed">
      <g
        v-for="line in EXAMPLE_LINES.filter(l => l.meaning)"
        :key="line.id"
        :transform="`translate(${line[props.layout].label.x} ${line[props.layout].label.y})`"
      >
        <rect
          :x="-(line.meaning!.length * 3.4 + 5)"
          y="-9"
          :width="line.meaning!.length * 6.8 + 10"
          height="18"
          rx="4"
          class="fill-canvas"
        />
        <text
          y="4"
          text-anchor="middle"
          class="fill-text-muted text-xs"
        >{{ line.meaning }}</text>
      </g>
    </template>
    <template v-if="props.step === 'require'">
      <g
        v-for="box in EXAMPLE_BOXES.filter(b => b.requirement)"
        :key="box.id"
        :transform="`translate(${chipX(box[props.layout].x + size.box.width / 2, box.requirement!)} ${box[props.layout].y + size.box.height + 5})`"
      >
        <rect
          :width="chipWidth(box.requirement!)"
          height="21"
          rx="5"
          class="fill-mint-soft stroke-mint/40"
        />
        <text
          :x="chipWidth(box.requirement!) / 2"
          y="14.5"
          text-anchor="middle"
          class="fill-mint text-[11px] font-semibold"
        >{{ box.requirement }}</text>
      </g>
    </template>
  </svg>
</template>
