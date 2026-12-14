// Result shapes published on `window` by the /dev benchmark pages and read by Playwright.

export interface RunMeasurement {
  status: string
  fingerprint: string
  processedEvents: number
  loggedEvents: number
  computeMs: number
  wallMs: number
  eventsPerSecond: number
  slices: number
  mainThreadDecodeMs: number
  maxBatchBytes: number
}

export interface EngineBenchmarkResults {
  complete: boolean
  userAgent: string
  engineVersion?: string
  initMs?: number
  binary?: RunMeasurement
  json?: RunMeasurement
  cancelLatencyMs?: number
  generation?: { sha256: string, bytes: number, ms: number }
  error?: string
}

export interface FramePhaseResult {
  phase: string
  frames: number
  fps: number
  p95FrameMs: number
  maxFrameMs: number
}

export interface CanvasBenchmarkResults {
  complete: boolean
  phases: FramePhaseResult[]
  error?: string
}

declare global {
  interface Window {
    __engineBench?: EngineBenchmarkResults
    __canvasBench?: CanvasBenchmarkResults
  }
}
