import { describe, expect, it } from 'vitest'
import { createId } from '../src'

describe('createId', () => {
  it('produces 26 Crockford base32 characters', () => {
    expect(createId()).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/)
  })

  it('encodes the timestamp in the first ten characters so ids sort by creation time', () => {
    const zeros = (length: number) => new Uint8Array(length)
    expect(createId(0, zeros)).toBe('0'.repeat(26))
    expect(createId(1_734_000_000_000, zeros).slice(0, 10)).toBe('01JEX78F00')
    expect(createId(1000, zeros) < createId(1001, zeros)).toBe(true)
  })

  it('uses the low five bits of each random byte', () => {
    const bytes = (length: number) => Uint8Array.from({ length }, (_, i) => i * 32 + 31)
    expect(createId(0, bytes).slice(10)).toBe('Z'.repeat(16))
  })

  it('rejects timestamps outside the 48-bit range', () => {
    expect(() => createId(-1)).toThrow(RangeError)
    expect(() => createId(2 ** 48)).toThrow(RangeError)
  })
})
