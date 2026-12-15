import { Code, Play, PencilRuler } from '@lucide/vue'

const GENERATE_UNAVAILABLE = 'Code generation is not available yet.'

/** The Design / Simulate / Generate tabs of an open project. */
export function useProjectModes(projectId: string) {
  const base = `/app/p/${encodeURIComponent(projectId)}`
  return [
    { id: 'design', label: 'Design', icon: PencilRuler, to: `${base}/design` },
    { id: 'simulate', label: 'Simulate', icon: Play, to: `${base}/simulate` },
    { id: 'generate', label: 'Generate', icon: Code, to: `${base}/generate`, disabledReason: GENERATE_UNAVAILABLE },
  ]
}
