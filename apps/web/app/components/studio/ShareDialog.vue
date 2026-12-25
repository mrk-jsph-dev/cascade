<script setup lang="ts">
import { Check, Copy } from '@lucide/vue'
import { encodeShareLink, MAX_SHARE_LINK_CHARS, type CascadeDocument } from '@cascade/model'
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import DisabledReason from '~/components/common/DisabledReason.vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'

/**
 * Makes a link that holds the whole design in its fragment, the part of an address browsers do not
 * send to the site. The link is built while the dialog is open and again whenever the design
 * changes, so the one copied always matches the design on the canvas.
 * Pass the document whose identity survives a save: a save changes only its time, and rebuilding the
 * link then would clear the message and the selection.
 */
const props = defineProps<{ doc: CascadeDocument }>()
const emit = defineEmits<{ export: [], restoreFocus: [] }>()
const open = defineModel<boolean>('open', { required: true })

const inputId = useId()
const field = useTemplateRef<{ $el: HTMLInputElement }>('field')
const link = ref('')
const failed = ref(false)
const copied = ref(false)
/** Set when the browser refuses the clipboard; the link is then selected for copying by hand. */
const copyByHand = ref(false)

let latest = 0
watch([open, () => props.doc], async ([isOpen]) => {
  const run = ++latest
  link.value = ''
  failed.value = false
  copied.value = false
  copyByHand.value = false
  if (!isOpen) return
  try {
    const fragment = await encodeShareLink(props.doc)
    if (run === latest) link.value = `${globalThis.location.origin}/app/open#${fragment}`
  }
  catch {
    if (run === latest) failed.value = true
  }
}, { immediate: true })

const count = (value: number) => value.toLocaleString('en')
const tooLong = computed(() => link.value.length > MAX_SHARE_LINK_CHARS)
const copyReason = computed(() => {
  if (failed.value) return 'The link could not be created.'
  if (!link.value) return 'Creating the link…'
  if (tooLong.value) return 'This design is too large for a link.'
  return undefined
})

async function copy(): Promise<void> {
  if (copyReason.value) return
  copied.value = false
  copyByHand.value = false
  try {
    await navigator.clipboard.writeText(link.value)
    copied.value = true
  }
  catch {
    copyByHand.value = true
    field.value?.$el.focus()
    field.value?.$el.select()
  }
}

function onCloseAutoFocus(event: Event): void {
  event.preventDefault()
  emit('restoreFocus')
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      class="grid-cols-[minmax(0,1fr)] bg-panel"
      @close-auto-focus="onCloseAutoFocus"
    >
      <DialogHeader>
        <DialogTitle>Share link</DialogTitle>
        <DialogDescription class="text-text-muted">
          Whoever opens the link sees a preview and can save their own copy.
        </DialogDescription>
      </DialogHeader>

      <p
        v-if="failed"
        role="alert"
        class="text-sm text-text"
      >
        The link could not be created. This browser may be too old for it. You can export the project
        and send the file instead.
      </p>
      <p
        v-else-if="tooLong"
        role="alert"
        class="text-sm text-text"
      >
        This design is too large for a link: it needs {{ count(link.length) }} characters, and links
        over {{ count(MAX_SHARE_LINK_CHARS) }} can be cut off by chat and mail apps. Export the
        project and send the file instead.
      </p>
      <div
        v-else
        class="grid gap-1.5"
      >
        <label
          :for="inputId"
          class="text-xs text-text"
        >Link</label>
        <Input
          :id="inputId"
          ref="field"
          :model-value="link"
          readonly
          :placeholder="link ? undefined : 'Creating the link…'"
          class="font-mono text-xs"
          data-testid="share-link"
          @focus="($event.target as HTMLInputElement).select()"
        />
      </div>

      <ul class="grid list-disc gap-1.5 pl-5 text-sm text-text-muted">
        <li>The link contains the whole design: every page, shape, note, decision and scenario.</li>
        <li>Anyone who has the link can read the design. It cannot be withdrawn.</li>
        <li>It holds the design as it is now. To share later changes, send a new link.</li>
        <li>Cascade does not upload the design. The app you send the link with does receive it.</li>
      </ul>

      <p
        role="status"
        class="min-h-5 text-sm text-text"
      >
        <template v-if="copied">
          Link copied.
        </template>
        <template v-else-if="copyByHand">
          The browser did not allow copying. The link is selected, so you can copy it yourself.
        </template>
      </p>

      <DialogFooter>
        <Button
          v-if="failed || tooLong"
          variant="outline"
          @click="emit('export')"
        >
          Export project
        </Button>
        <DisabledReason
          v-slot="{ describedBy }"
          :reason="copyReason"
        >
          <Button
            :disabled="!!copyReason"
            :aria-describedby="describedBy"
            @click="copy"
          >
            <component
              :is="copied ? Check : Copy"
              aria-hidden="true"
            /> Copy link
          </Button>
        </DisabledReason>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
