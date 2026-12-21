import { describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { useCommittedText } from '~/composables/useCommittedText'
import { componentNameRule } from '~/studio/fieldRules'

function setup(initial = 'Service', taken = ['Database']) {
  const value = ref(initial)
  const commits: string[] = []
  const field = useCommittedText(() => value.value, {
    validate: componentNameRule(() => taken),
    onCommit: (text) => {
      commits.push(text)
      value.value = text
    },
  })
  return { value, commits, field }
}

describe('useCommittedText', () => {
  it('commits trimmed valid text once, and an unchanged draft commits nothing', () => {
    const { commits, field } = setup()
    field.draft.value = '  Orders  '
    expect(field.commit()).toBe(true)
    expect(commits).toEqual(['Orders'])
    expect(field.commit()).toBe(true)
    expect(commits).toEqual(['Orders'])
  })

  it('refuses empty, whitespace-only, duplicate and over-long names with the reason, keeping the draft', () => {
    const { commits, field } = setup()
    for (const [text, reason] of [['', 'Enter a name.'], ['   ', 'Enter a name.'], ['Database', 'Another component already uses this name.'], ['x'.repeat(81), 'Use at most 80 characters.']] as const) {
      field.draft.value = text
      expect(field.commit()).toBe(false)
      expect(field.error.value).toBe(reason)
      expect(field.draft.value).toBe(text)
    }
    expect(commits).toEqual([])
  })

  it('a held draft skips the next change, and revert restores the stored value', async () => {
    const { commits, field, value } = setup()
    field.draft.value = 'Held'
    field.hold()
    field.onChange()
    expect(commits).toEqual([])
    field.onChange()
    expect(commits).toEqual(['Held'])
    field.draft.value = 'Other'
    field.revert()
    expect(field.draft.value).toBe('Held')
    value.value = 'From elsewhere'
    await nextTick()
    expect(field.draft.value).toBe('From elsewhere')
  })
})
