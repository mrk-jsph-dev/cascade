import { describe, expect, it } from 'vitest'
import { isFatalEngineError } from '~/engine/fatalError'

describe('isFatalEngineError', () => {
  const healthy = () => '1.0.0'
  const dead = () => {
    throw new Error('runtime exited')
  }

  it('treats a WebAssembly trap as fatal even when the runtime still answers', () => {
    expect(isFatalEngineError(new WebAssembly.RuntimeError('unreachable'), healthy)).toBe(true)
  })

  it('treats an exception as recoverable while the runtime answers', () => {
    expect(isFatalEngineError(new Error('System.InvalidOperationException: bad'), healthy)).toBe(false)
  })

  it('treats any error as fatal once the runtime no longer answers', () => {
    expect(isFatalEngineError(new Error('anything'), dead)).toBe(true)
  })
})
