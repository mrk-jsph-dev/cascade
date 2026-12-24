// Commands and lookups for the recorded architecture decisions (design.decisions). The plan
// numbers their records in list order, so commands never reorder them: a new decision goes last,
// and an edited one keeps its place and id.
import { createId, type CascadeDocument, type DesignDecision } from '@cascade/model'
import { CommandError, type Command, type IdSource } from './commands'
import { CAPABILITY_LABEL, PATTERN_LABEL, scopeName } from './designLabels'
import { description, displayName } from './fieldRules'
import { KIND_LABEL } from './kindCatalog'

/** Schema limits (packages/model/schema): decisions per project, and links per decision. */
export const MAX_DECISIONS = 100
export const MAX_RELATED = 20

export const DECISION_STATUSES: ReadonlyArray<{ value: DesignDecision['status'], label: string, description: string }> = [
  { value: 'proposed', label: 'Proposed', description: 'Under consideration.' },
  { value: 'accepted', label: 'Accepted', description: 'In effect.' },
  { value: 'superseded', label: 'Superseded', description: 'Replaced by a later decision. It stays in the plan as history.' },
]

export const DECISION_STATUS_LABEL = Object.fromEntries(DECISION_STATUSES.map(s => [s.value, s.label])) as Record<DesignDecision['status'], string>

export type DecisionInput = Omit<DesignDecision, 'id'>

/** The record number the plan gives the decision at `index`: "0001", "0002" and so on. */
export const recordNumber = (index: number): string => String(index + 1).padStart(4, '0')

export interface DecisionErrors {
  title?: string
  statement?: string
  rationale?: string
}

/** What to correct before the decision can be saved, by field. */
export function decisionErrors(input: Pick<DecisionInput, 'title' | 'statement' | 'rationale'>): DecisionErrors {
  const title = displayName(input.title.trim())
  const statement = input.statement.trim() ? description(input.statement.trim()) : 'Say what was decided.'
  const rationale = description(input.rationale.trim())
  return { ...(title ? { title } : {}), ...(statement ? { statement } : {}), ...(rationale ? { rationale } : {}) }
}

function stored(id: string, input: DecisionInput): DesignDecision {
  return {
    id,
    title: input.title.trim(),
    statement: input.statement.trim(),
    rationale: input.rationale.trim(),
    status: input.status,
    relatedIds: [...input.relatedIds],
  }
}

function withDecisions(doc: CascadeDocument, decisions: DesignDecision[]): CascadeDocument {
  return { ...doc, design: { ...doc.design, decisions } }
}

export function addDecision(input: DecisionInput, newId: IdSource = createId): { command: Command, decisionId: string } {
  const decisionId = newId()
  return {
    decisionId,
    command: {
      label: 'Add decision',
      apply(doc) {
        if (doc.design.decisions.length >= MAX_DECISIONS) throw new CommandError(`A project can have at most ${MAX_DECISIONS} decisions.`)
        return withDecisions(doc, [...doc.design.decisions, stored(decisionId, input)])
      },
    },
  }
}

function existing(doc: CascadeDocument, id: string): DesignDecision {
  const decision = doc.design.decisions.find(d => d.id === id)
  if (!decision) throw new CommandError('The decision no longer exists.')
  return decision
}

export function updateDecision(id: string, input: DecisionInput): Command {
  return {
    label: 'Edit decision',
    apply(doc) {
      existing(doc, id)
      return withDecisions(doc, doc.design.decisions.map(d => (d.id === id ? stored(id, input) : d)))
    },
  }
}

export function supersedeDecision(id: string): Command {
  return {
    label: 'Mark decision superseded',
    apply(doc) {
      if (existing(doc, id).status === 'superseded') return doc
      return withDecisions(doc, doc.design.decisions.map(d => (d.id === id ? { ...d, status: 'superseded' } : d)))
    },
  }
}

/** Deletes a decision, and the links other decisions have to it. */
export function removeDecision(id: string): Command {
  return {
    label: 'Delete decision',
    apply(doc) {
      existing(doc, id)
      return withDecisions(doc, doc.design.decisions
        .filter(d => d.id !== id)
        .map(d => (d.relatedIds.includes(id) ? { ...d, relatedIds: d.relatedIds.filter(r => r !== id) } : d)))
    },
  }
}

/** Everything a decision can be linked to, named for people; `except` is the decision itself. */
export function relatedOptions(doc: CascadeDocument, except?: string): Array<{ value: string, label: string }> {
  const { design } = doc
  return [
    ...doc.nodes.map(n => ({ value: n.id, label: `${KIND_LABEL[n.kind]}: ${n.name}` })),
    ...doc.edges.map(e => ({ value: e.id, label: `Connection: ${scopeName(doc, { level: 'connection', targetId: e.id })}` })),
    ...design.applications.map(a => ({ value: a.id, label: `Application: ${a.name}` })),
    ...design.technologies.map(t => ({ value: t.id, label: `Technology: ${CAPABILITY_LABEL[t.capability]}, ${scopeName(doc, t.scope)}` })),
    ...design.patterns.map(p => ({ value: p.id, label: `Pattern: ${PATTERN_LABEL[p.pattern]}, ${scopeName(doc, p.scope)}` })),
    ...design.qualityRequirements.map(q => ({ value: q.id, label: `Requirement: ${q.requirement}` })),
    ...design.constraints.map(c => ({ value: c.id, label: `Constraint: ${c.statement}` })),
    ...design.assumptions.map(a => ({ value: a.id, label: `Assumption: ${a.statement}` })),
    ...design.decisions.flatMap((d, i) => (d.id === except ? [] : [{ value: d.id, label: `Decision ${recordNumber(i)}: ${d.title}` }])),
  ]
}
