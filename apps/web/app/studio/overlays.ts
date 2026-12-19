// Quality overlays: a read-only view of the requirements and patterns recorded for one quality
// attribute, placed on the components and connections they are scoped to. Overlays are derived
// from the document on demand and never stored in it; they show design intent, not measurements.
import type { CascadeDocument, DesignScope, QualityAttribute } from '@cascade/model'
import { formatTarget, PATTERN_ATTRIBUTE, PATTERN_LABEL, QUALITY_ATTRIBUTE_LABEL, scopeName, scopeTarget } from './designLabels'

export type OverlayId = 'scalability' | 'reliability' | 'observability' | 'security'

export const OVERLAYS: ReadonlyArray<{ id: OverlayId, attribute: QualityAttribute, verifyTitle: string }> = [
  { id: 'scalability', attribute: 'performance-scaling', verifyTitle: 'Verify capacity' },
  { id: 'reliability', attribute: 'reliability', verifyTitle: 'Verify behavior' },
  { id: 'observability', attribute: 'observability', verifyTitle: 'Verify telemetry' },
  { id: 'security', attribute: 'security', verifyTitle: 'Verify permissions' },
]

export function overlayLabel(id: OverlayId): string {
  return QUALITY_ATTRIBUTE_LABEL[OVERLAYS.find(o => o.id === id)!.attribute]
}

/** set: a decided item. open: nobody has decided it yet. delegated: left to the coding agent. */
export type ChipTone = 'set' | 'open' | 'delegated'

export interface OverlayChip {
  key: string
  label: string
  tone: ChipTone
}

export interface OverlayItem {
  key: string
  /** Requirement or pattern id in the document. */
  id: string
  kind: 'requirement' | 'pattern'
  scope: DesignScope
  scopeName: string
  summary: string
  target?: string
  tone: ChipTone
}

export interface OverlayView {
  id: OverlayId
  attribute: QualityAttribute
  items: OverlayItem[]
  nodeChips: Map<string, OverlayChip[]>
  edgeChips: Map<string, OverlayChip[]>
  /** Verification criteria of the overlay's items, deduplicated, in document order. */
  verification: string[]
  /** Applications drawn as trust boundaries; only the security overlay has them. */
  boundaries: Array<{ id: string, name: string, nodeIds: string[] }>
}

function toneOf(status: string): ChipTone {
  return status === 'confirmed' ? 'set' : status === 'delegated' ? 'delegated' : 'open'
}

function chipLabel(text: string, tone: ChipTone): string {
  const short = text.length > 40 ? `${text.slice(0, 39)}…` : text
  return tone === 'open' ? `${short} · undecided` : tone === 'delegated' ? `${short} · delegated` : short
}

export function deriveOverlay(doc: CascadeDocument, id: OverlayId): OverlayView {
  const { attribute, id: overlayId } = OVERLAYS.find(o => o.id === id)!
  const items: OverlayItem[] = []
  for (const r of doc.design.qualityRequirements) {
    if (r.attribute !== attribute) continue
    items.push({
      key: `requirement:${r.id}`,
      id: r.id,
      kind: 'requirement',
      scope: r.scope,
      scopeName: scopeName(doc, r.scope),
      summary: r.requirement,
      target: r.target ? formatTarget(r.target) : undefined,
      tone: toneOf(r.decision.status),
    })
  }
  for (const p of doc.design.patterns) {
    if (PATTERN_ATTRIBUTE[p.pattern] !== attribute) continue
    items.push({
      key: `pattern:${p.id}`,
      id: p.id,
      kind: 'pattern',
      scope: p.scope,
      scopeName: scopeName(doc, p.scope),
      summary: p.purpose ? `${PATTERN_LABEL[p.pattern]}: ${p.purpose}` : PATTERN_LABEL[p.pattern],
      tone: toneOf(p.decision.status),
    })
  }

  const nodeChips = new Map<string, OverlayChip[]>()
  const edgeChips = new Map<string, OverlayChip[]>()
  for (const item of items) {
    const target = scopeTarget(item.scope)
    if (!target) continue
    const text = item.kind === 'pattern'
      ? PATTERN_LABEL[doc.design.patterns.find(p => p.id === item.id)!.pattern]
      : item.target ?? item.summary
    const chip = { key: item.key, label: chipLabel(text, item.tone), tone: item.tone }
    const map = target.nodeId ? nodeChips : edgeChips
    const key = target.nodeId ?? target.edgeId!
    map.set(key, [...(map.get(key) ?? []), chip])
  }

  const verification: string[] = []
  const seen = new Set<string>()
  const add = (list: readonly string[]) => list.forEach((v) => {
    if (!seen.has(v)) {
      seen.add(v)
      verification.push(v)
    }
  })
  for (const r of doc.design.qualityRequirements) if (r.attribute === attribute) add(r.verification)
  for (const p of doc.design.patterns) if (PATTERN_ATTRIBUTE[p.pattern] === attribute) add(p.verification)

  const boundaries = overlayId === 'security'
    ? doc.design.applications.filter(app => app.nodeIds.length > 0).map(app => ({ id: app.id, name: app.name, nodeIds: [...app.nodeIds] }))
    : []

  return { id: overlayId, attribute, items, nodeChips, edgeChips, verification, boundaries }
}
