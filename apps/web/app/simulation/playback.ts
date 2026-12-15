// The Lab's virtual clock. Playback moves a cursor through results that are already computed:
// the cursor advances at `speed` × real time and never passes the time the engine has reached, so
// a run can be watched while it is still being computed. Pausing stops the cursor; the engine
// keeps computing ahead independently.

export const PLAYBACK_SPEEDS = [0.5, 1, 2, 5, 10, 25, 50] as const

export class PlaybackClock {
  /** Virtual time shown, in microseconds. */
  cursor = 0
  playing = false
  speed = 1
  private lastTick: number | null = null

  constructor(public duration: number) {}

  play(now: number): void {
    if (this.cursor >= this.duration) this.cursor = 0
    this.playing = true
    this.lastTick = now
  }

  pause(): void {
    this.playing = false
    this.lastTick = null
  }

  /**
   * Advances the cursor by the real time elapsed since the previous tick, up to `available`.
   * Reaching the end of the run pauses playback. Returns whether the cursor moved.
   */
  tick(now: number, available: number): boolean {
    if (!this.playing) return false
    const elapsed = this.lastTick === null ? 0 : now - this.lastTick
    this.lastTick = now
    const next = Math.min(this.cursor + elapsed * 1000 * this.speed, available, this.duration)
    const moved = next !== this.cursor
    this.cursor = Math.max(this.cursor, next)
    if (this.cursor >= this.duration) this.pause()
    return moved
  }

  seek(micros: number, available: number): void {
    this.cursor = Math.max(0, Math.min(micros, available, this.duration))
  }
}
