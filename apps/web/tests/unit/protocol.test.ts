import { describe, expect, it } from 'vitest'
import { parseSliceStatus } from '~/engine/protocol'

describe('parseSliceStatus', () => {
  it('accepts the shape produced by the engine', () => {
    const json = '{"status":"Running","processedEvents":10,"loggedEvents":17,"virtualTimeMicros":5000}'
    expect(parseSliceStatus(json)).toEqual({ status: 'Running', processedEvents: 10, loggedEvents: 17, virtualTimeMicros: 5000 })
  })

  it('rejects unknown statuses', () => {
    expect(() => parseSliceStatus('{"status":"Paused","processedEvents":0,"loggedEvents":0,"virtualTimeMicros":0}')).toThrow(TypeError)
  })

  it('rejects missing or non-numeric counters', () => {
    expect(() => parseSliceStatus('{"status":"Completed","processedEvents":"1","loggedEvents":0,"virtualTimeMicros":0}')).toThrow(TypeError)
    expect(() => parseSliceStatus('{"status":"Completed","loggedEvents":0,"virtualTimeMicros":0}')).toThrow(TypeError)
  })

  it('rejects non-object JSON', () => {
    expect(() => parseSliceStatus('null')).toThrow(TypeError)
  })
})
