import type { FramePhaseResult } from '~/types/benchmarks'

/**
 * Samples requestAnimationFrame intervals for `durationMs`, calling `perFrame` once per frame
 * before the browser paints. The first interval is dropped because it includes scheduling
 * latency rather than frame time. Reports mean FPS, p95 and max frame time.
 */
export function measureFrames(phase: string, durationMs: number, perFrame: (frame: number) => void): Promise<FramePhaseResult> {
  return new Promise((resolve) => {
    const intervals: number[] = []
    const start = performance.now()
    let last = start
    let frame = 0

    const tick = (now: number) => {
      intervals.push(now - last)
      last = now
      perFrame(frame++)
      if (now - start < durationMs) {
        requestAnimationFrame(tick)
        return
      }
      const sorted = intervals.slice(1).sort((a, b) => a - b)
      const round1 = (value: number) => Math.round(value * 10) / 10
      resolve({
        phase,
        frames: sorted.length,
        fps: Math.round(sorted.length / ((now - start) / 1000)),
        p95FrameMs: round1(sorted[Math.floor(sorted.length * 0.95)] ?? 0),
        maxFrameMs: round1(sorted.at(-1) ?? 0),
      })
    }
    requestAnimationFrame(tick)
  })
}
