import { describe, expect, it } from 'vitest'
import { descriptionError, projectNameError } from '~/utils/projectForm'

describe('projectNameError', () => {
  it.each([
    ['Shop', null],
    ['  Shop  ', null],
    ['x'.repeat(80), null],
    ['', 'Enter a project name.'],
    ['   ', 'Enter a project name.'],
    ['x'.repeat(81), 'Use at most 80 characters (currently 81).'],
    ['a\nb', 'Remove line breaks and other control characters.'],
    ['a\u007fb', 'Remove line breaks and other control characters.'],
    [` ${'x'.repeat(80)} `, null],
  ])('%j → %j', (name, error) => {
    expect(projectNameError(name)).toBe(error)
  })
})

describe('descriptionError', () => {
  it('allows line breaks and tabs but not other control characters', () => {
    expect(descriptionError('line one\nline two\tend')).toBeNull()
    expect(descriptionError('bell\u0007')).toBe('Remove control characters.')
    expect(descriptionError('x'.repeat(2001))).toMatch(/at most 2000/)
  })

  it('accepts the maximum length and CRLF, and rejects DEL', () => {
    expect(descriptionError('x'.repeat(2000))).toBeNull()
    expect(descriptionError('line\r\nnext')).toBeNull()
    expect(descriptionError('del\u007f')).toBe('Remove control characters.')
  })
})
