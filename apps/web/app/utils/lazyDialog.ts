import { type Component, defineComponent, h, ref, shallowRef, watch } from 'vue'
import LoadFailure from '~/components/common/LoadFailure.vue'
import LoadFailureDialog from '~/components/common/LoadFailureDialog.vue'

type Listener = (...args: unknown[]) => void

/**
 * A dialog or popover whose code is downloaded when it is first rendered. Unlike
 * defineAsyncComponent, which renders nothing when the download fails, it then says so and offers a
 * retry; a successful retry shows the dialog the user asked for.
 *
 * Props, listeners and slots go to the loaded component. Closing the failure message has to undo the
 * request that opened the dialog, or the next request would change nothing: it emits `update:open`
 * (false) and `close`, whichever the caller listens to, and `load-cancelled` for a dialog that is
 * opened by other state. With `inline` the message replaces content inside an open popover.
 */
export function lazyDialog<T extends Component>(label: string, load: () => Promise<{ default: T }>, options: { inline?: boolean } = {}): T {
  const loaded = shallowRef<Component>()
  return defineComponent({
    name: 'LazyDialog',
    inheritAttrs: false,
    props: { open: { type: Boolean, default: undefined } },
    emits: ['loadCancelled'],
    setup(props, { attrs, slots, emit }) {
      const failures = ref(0)
      const busy = ref(false)

      async function attempt(): Promise<void> {
        if (loaded.value || busy.value) return
        busy.value = true
        try {
          loaded.value = (await load()).default
        }
        catch (error) {
          console.error(`${label} did not load:`, error)
          failures.value++
        }
        finally {
          busy.value = false
        }
      }

      function cancel(): void {
        failures.value = 0
        for (const [name, args] of [['onUpdate:open', [false]], ['onClose', []]] as const) {
          (attrs[name] as Listener | undefined)?.(...args)
        }
        emit('loadCancelled')
      }

      function restoreFocus(event: Event): void {
        const listener = attrs.onRestoreFocus as Listener | undefined
        if (!listener) return
        event.preventDefault()
        listener()
      }

      void attempt()
      watch(() => props.open, open => open && void attempt())

      return () => {
        if (loaded.value) return h(loaded.value, props.open === undefined ? attrs : { ...attrs, open: props.open }, slots)
        if (failures.value === 0 || props.open === false) return null
        const state = { busy: busy.value, retried: failures.value > 1, onRetry: attempt }
        return options.inline
          ? h(LoadFailure, { ...state, class: 'max-w-72 p-2' })
          : h(LoadFailureDialog, { ...state, label, onClose: cancel, onCloseAutoFocus: restoreFocus })
      }
    },
  }) as unknown as T
}
