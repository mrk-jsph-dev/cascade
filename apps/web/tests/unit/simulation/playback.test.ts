import { describe, expect, it } from 'vitest'
import { PlaybackClock } from '~/simulation/playback'

describe('PlaybackClock', () => {
  it('advances by real time × speed and stops at the computed time', () => {
    const clock = new PlaybackClock(10_000_000)
    clock.speed = 2
    clock.play(1000)
    clock.tick(1500, 10_000_000)
    expect(clock.cursor).toBe(1_000_000)
    clock.tick(4000, 3_000_000)
    expect(clock.cursor).toBe(3_000_000)
  })

  it('freezes while paused', () => {
    const clock = new PlaybackClock(10_000_000)
    clock.play(0)
    clock.tick(100, 10_000_000)
    clock.pause()
    expect(clock.tick(5000, 10_000_000)).toBe(false)
    expect(clock.cursor).toBe(100_000)
    clock.play(6000)
    clock.tick(6100, 10_000_000)
    expect(clock.cursor).toBe(200_000)
  })

  it('pauses at the end and restarts from the beginning when played again', () => {
    const clock = new PlaybackClock(1_000_000)
    clock.play(0)
    clock.tick(5000, 1_000_000)
    expect(clock.cursor).toBe(1_000_000)
    expect(clock.playing).toBe(false)
    clock.play(6000)
    expect(clock.cursor).toBe(0)
  })

  it('clamps seeks to what is available', () => {
    const clock = new PlaybackClock(1_000_000)
    clock.seek(900_000, 400_000)
    expect(clock.cursor).toBe(400_000)
    clock.seek(-5, 400_000)
    expect(clock.cursor).toBe(0)
  })
})
