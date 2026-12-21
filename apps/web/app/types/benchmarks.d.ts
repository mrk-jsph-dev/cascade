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
  /** Validation and plan preview of synthetic multi-page documents at multiples of the limits. */
  documents?: DocumentMeasurement[]
  error?: string
}

export interface DocumentMeasurement {
  scale: number
  nodes: number
  edges: number
  pages: number
  validateMs: number
  planPreviewMs: number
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
  /** Multiple of the 100-node / 300-edge limits drawn. */
  scale?: number
  phases: FramePhaseResult[]
  error?: string
}

declare global {
  interface Window {
    __engineBench?: EngineBenchmarkResults
    __canvasBench?: CanvasBenchmarkResults
  }
}
