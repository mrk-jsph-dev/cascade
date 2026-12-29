// Chips on the canvas, on the items they are about: the recorded requirements, and what the review
// finds open. Derived from the document when they are shown and never stored. They say what the user
// asked for; nothing here is measured or suggested.
import type { CascadeDocument } from '@cascade/model'
import { cardId } from './cardIds'
import { formatTarget, QUALITY_ATTRIBUTE_LABEL, scopeTarget } from './designLabels'
import type { OpenItem } from './readiness'

/** set: decided. open: nobody has decided it yet. delegated: left to the coding agent. */
export type ChipTone = 'set' | 'open' | 'delegated'

/** About how many characters fit on one line of a chip. */
export const CHIP_LINE = 38

export interface RequirementChip {
  key: string
  label: string
  tone: ChipTone
}

export interface RequirementChips {
  /** By canvas node id and by canvas line id. */
  nodes: Map<string, RequirementChip[]>
  edges: Map<string, RequirementChip[]>
  /** Requirements of the whole system or an application, which no single item can carry. */
  elsewhere: number
}

// The words of a note stay on one line together.
const TONE_NOTE: Record<ChipTone, string> = { set: '', open: ' ·\u00a0not\u00a0decided', delegated: ' ·\u00a0left\u00a0to\u00a0the\u00a0agent' }
/** Two lines of a chip. */
const MAX_LENGTH = 2 * CHIP_LINE

/** The text in at most `max` characters, cut between words. */
export function shortened(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const words = cut.slice(0, Math.max(cut.lastIndexOf(' '), 0)).replace(/[\s,;:.·]+$/, '')
  return `${words.length > max / 2 ? words : cut.slice(0, max - 1)}…`
}

export function requirementChips(doc: CascadeDocument): RequirementChips {
  const chips: RequirementChips = { nodes: new Map(), edges: new Map(), elsewhere: 0 }
  for (const { id, attribute, requirement, target, scope, decision } of doc.design.qualityRequirements) {
    const at = scopeTarget(scope)
    if (!at) {
      chips.elsewhere++
      continue
    }
    const text = `${QUALITY_ATTRIBUTE_LABEL[attribute]}: ${target ? formatTarget(target) : requirement.replace(/\.$/, '')}`
    const tone: ChipTone = decision.status === 'confirmed' ? 'set' : decision.status === 'delegated' ? 'delegated' : 'open'
    const chip = { key: id, label: `${shortened(text, MAX_LENGTH - TONE_NOTE[tone].length)}${TONE_NOTE[tone]}`, tone }
    const [map, key] = at.nodeId ? [chips.nodes, at.nodeId] : [chips.edges, at.edgeId!]
    map.set(key, [...(map.get(key) ?? []), chip])
  }
  return chips
}

/**
 * What the review finds open, as one short mark on each item it is about. The review lists every
 * decision in full, so a mark only names the topics, or counts them when they do not fit on its line.
 */
export function reviewChips(open: readonly OpenItem[]): Pick<RequirementChips, 'nodes' | 'edges'> {
  const chips = { nodes: new Map<string, RequirementChip[]>(), edges: new Map<string, RequirementChip[]>() }
  const topics = new Map<string, string[]>()
  for (const { target, topic, state } of open) {
    if (state === 'draft' || !target) continue
    const { serviceId, stageId, nodeId, edgeId } = target
    if (serviceId || stageId) {
      const id = cardId(serviceId ? { kind: 'service', id: serviceId } : { kind: 'stage', id: stageId! })
      chips.nodes.set(id, [{ key: id, label: state === 'unconfirmed' ? 'Not confirmed' : 'Undecided', tone: 'open' }])
      continue
    }
    const id = nodeId ?? edgeId
    if (!id || !topic) continue
    const all = [...new Set([...(topics.get(id) ?? []), topic])]
    topics.set(id, all)
    const named = `${all.join(', ')} · undecided`
    const label = all.length === 1 || named.length <= CHIP_LINE ? named : `${all.length} undecided`
    const map = nodeId ? chips.nodes : chips.edges
    map.set(id, [{ key: id, label, tone: 'open' }])
  }
  return chips
}
