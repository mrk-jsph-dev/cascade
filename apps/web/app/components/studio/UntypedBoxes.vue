<script setup lang="ts">
import type { Annotation, Page } from '@cascade/model'
import { ChevronDown } from '@lucide/vue'
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'
import { Button } from '~/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import type { useCanvasCards } from '~/composables/useCanvasCards'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { valueKind } from '~/studio/canvasCards'
import { convertBoxes } from '~/studio/convertShape'
import { annotationLabel } from '~/studio/projection'
import AddList from './AddList.vue'
import { setBoxInPlan } from '~/studio/drawingCommands'

/**
 * Asked before a plan is generated: what the boxes without a type are. Each can get a type, go into
 * the plan as a part whose type is not decided, or stay out of it. The answer is kept in the
 * project, so a box is asked about once.
 */
const props = defineProps<{ boxes: ReadonlyArray<{ page: Page, box: Annotation }>, board: ReturnType<typeof useCanvasCards> }>()
const studio = useStudioContext()
const doc = useStudioDocument()

const nameOf = (box: Annotation) => box.text.trim().split('\n')[0] || `${annotationLabel(box)} without text`
const several = computed(() => doc.value.pages.length > 1)
const choosing = ref<string>()

function answer(boxes: ReadonlyArray<{ page: Page, box: Annotation }>, include: boolean): void {
  const pages = new Map<string, string[]>()
  for (const { page, box } of boxes) pages.set(page.id, [...(pages.get(page.id) ?? []), box.id])
  const commands = [...pages].map(([pageId, ids]) => setBoxInPlan(pageId, ids, include))
  studio.execute({ label: include ? 'Include in the plan' : 'Leave out of the plan', apply: current => commands.reduce((next, command) => command.apply(next), current) })
}

async function convert(page: Page, box: Annotation, value: string): Promise<void> {
  choosing.value = undefined
  const kind = valueKind(value)
  if (kind !== 'component' && !(await props.board.need(kind))) {
    toast.error('That could not be loaded. Check your connection and try again.')
    return
  }
  const { command } = convertBoxes(doc.value, props.board.cards.value, page.id, [box.id], value)
  studio.execute(command)
}
</script>

<template>
  <section
    aria-labelledby="untyped-title"
    data-testid="untyped-boxes"
  >
    <h3
      id="untyped-title"
      class="text-base font-semibold text-text"
    >
      {{ props.boxes.length === 1 ? 'What is this box?' : `What are these ${props.boxes.length} boxes?` }}
    </h3>
    <p class="mt-1 text-sm text-text-muted">
      A type is optional. A box can also go in the plan as an open question, or stay out of it.
    </p>
    <ul class="mt-4 grid divide-y divide-line border-y border-line">
      <li
        v-for="{ page, box } in props.boxes"
        :key="box.id"
        class="flex flex-wrap items-center gap-2 py-2.5"
      >
        <span class="min-w-40 flex-1 text-sm font-medium [overflow-wrap:anywhere] text-text">{{ nameOf(box) }}<span
          v-if="several"
          class="block text-xs font-normal text-text-muted"
        >on {{ page.name }}</span></span>
        <div
          role="group"
          :aria-label="nameOf(box)"
          class="flex flex-wrap gap-1.5"
        >
          <Popover
            :open="choosing === box.id"
            @update:open="choosing = $event ? box.id : undefined"
          >
            <PopoverTrigger as-child>
              <Button
                variant="outline"
                size="sm"
              >
                Choose a type <ChevronDown aria-hidden="true" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              :collision-padding="8"
              class="w-[min(21rem,calc(100vw-1rem))] p-2"
              :aria-label="`What is ${nameOf(box)}?`"
            >
              <AddList
                :boxes="1"
                @choose="convert(page, box, $event)"
                @close="choosing = undefined"
              />
            </PopoverContent>
          </Popover>
          <Button
            variant="ghost"
            size="sm"
            @click="answer([{ page, box }], true)"
          >
            Not decided
          </Button>
          <Button
            variant="ghost"
            size="sm"
            @click="answer([{ page, box }], false)"
          >
            Leave out
          </Button>
        </div>
      </li>
    </ul>
    <div
      v-if="props.boxes.length > 1"
      class="mt-4 flex flex-wrap gap-2"
    >
      <Button
        variant="outline"
        size="sm"
        @click="answer(props.boxes, true)"
      >
        All not decided
      </Button>
      <Button
        variant="outline"
        size="sm"
        @click="answer(props.boxes, false)"
      >
        Leave all out
      </Button>
    </div>
  </section>
</template>
