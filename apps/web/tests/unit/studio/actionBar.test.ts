import { describe, expect, it } from 'vitest'
import { technologyUnavailableReason } from '~/studio/actionBar'

describe('technologyUnavailableReason', () => {
  it('explains why a traffic source has no Technology action', () => {
    expect(technologyUnavailableReason({ kind: 'trafficSource' })).toBe('No technology options for this kind of component')
    expect(technologyUnavailableReason({ kind: 'service' })).toBeUndefined()
  })
})
