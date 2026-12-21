import { ref, watch, type Ref } from 'vue'

/**
 * Draft text that commits only when valid: the inspector's text fields and the name field on a
 * canvas card share it, so both refuse the same input with the same reason.
 *
 * `commit` trims, does nothing when the text is unchanged, and otherwise validates; invalid text
 * stays in the draft with `error` set. `hold` marks the draft as kept uncommitted: a panel closing
 * on Escape hides the focused input, and the blur that follows would otherwise fire `change` and
 * commit text that was never confirmed. The next `change` is then skipped, and an edit, a focus or
 * an explicit commit ends the hold.
 */
export function useCommittedText(value: () => string, options: {
  validate?: (text: string) => string | null
  onCommit: (text: string) => void
}): {
  draft: Ref<string>
  error: Ref<string | null>
  /** Commits a valid change; returns whether the draft is now settled (committed or unchanged). */
  commit: () => boolean
  revert: () => void
  hold: () => void
  release: () => void
  /** For the input's `change` event: commits unless held. */
  onChange: () => void
} {
  const draft = ref(value())
  const error = ref<string | null>(null)
  let held = false

  watch(value, (next) => {
    draft.value = next
    error.value = null
  })

  function commit(): boolean {
    held = false
    const text = draft.value.trim()
    if (text === value()) {
      draft.value = text
      error.value = null
      return true
    }
    error.value = options.validate?.(text) ?? null
    if (error.value) return false
    options.onCommit(text)
    return true
  }

  return {
    draft,
    error,
    commit,
    revert: () => {
      draft.value = value()
      error.value = null
    },
    hold: () => {
      held = draft.value.trim() !== value()
    },
    release: () => {
      held = false
    },
    onChange: () => {
      if (held) {
        held = false
        return
      }
      commit()
    },
  }
}
