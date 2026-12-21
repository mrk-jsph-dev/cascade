import { Play, PencilRuler } from '@lucide/vue'

/** The Design / Simulate tabs of an open project. */
export function useProjectModes(projectId: string) {
  const base = `/app/p/${encodeURIComponent(projectId)}`
  return [
    { id: 'design', label: 'Design', icon: PencilRuler, to: `${base}/design` },
    { id: 'simulate', label: 'Simulate', icon: Play, to: `${base}/simulate` },
  ]
}
