// Commands that edit the semantic design section (technology choices, application structure,
// quality requirements and patterns). Like every command they are pure; the store rejects any
// result that breaks the schema or the integrity rules, such as a quality target without the
// user's confirmation.
import { createId } from '@cascade/model'
import type { ArchitectureStyle,
  ApplicationDesign, ApplicationModule, ApplicationOrganization, CapabilityGroup, CascadeDocument, Decision, DependencyRule, DesignScope,
  EngineeringPattern, PatternSelection, QualityAttribute, QualityRequirement, QualityTarget,
} from '@cascade/model'
import { CommandError, type Command, type IdSource } from './commands'
import { findNode } from './documentEdits'
import { CAPABILITY_LABEL, PATTERN_LABEL, sameScope } from './designLabels'

/** A decision the user makes in the editor: a value they chose, or an explicit open state. */
export type UserDecision = 'confirmed' | 'unresolved' | 'delegated'

export function userDecision(status: UserDecision): Decision {
  return status === 'confirmed' ? { status, source: 'user' } : { status }
}

/**
 * The editor's starting decision for an existing item. A proposed value (from a recommendation,
 * an import or a default) has no editor state of its own: it starts as "Not decided yet" and is
 * flagged so the editor can say so and offer to confirm it as is. Nothing is confirmed silently.
 */
export function editorDecision(decision: Decision | undefined): { decision: UserDecision, wasProposed: boolean } {
  if (!decision) return { decision: 'confirmed', wasProposed: false }
  return decision.status === 'proposed' ? { decision: 'unresolved', wasProposed: true } : { decision: decision.status, wasProposed: false }
}

function withDesign(doc: CascadeDocument, patch: Partial<CascadeDocument['design']>): CascadeDocument {
  return { ...doc, design: { ...doc.design, ...patch } }
}

/** What to record for one capability: a chosen option, an open decision, or nothing at all. */
export type TechnologyValue = { choice: string } | 'unresolved' | 'delegated' | 'clear'

/**
 * Records the technology for one capability in one scope. A scope holds at most one selection per
 * capability, so a new value replaces the previous one and keeps its id. 'clear' removes it.
 */
export function setTechnology(scope: DesignScope, capability: CapabilityGroup, value: TechnologyValue, newId: IdSource = createId): Command {
  const id = newId()
  const what = CAPABILITY_LABEL[capability].toLowerCase()
  const label = value === 'clear'
    ? `Clear ${what}`
    : value === 'unresolved' ? `Mark ${what} unresolved` : value === 'delegated' ? `Leave ${what} to the coding agent` : `Choose ${what}`
  return {
    label,
    apply(doc) {
      const technologies = doc.design.technologies
      const index = technologies.findIndex(item => item.capability === capability && sameScope(item.scope, scope))
      if (value === 'clear') {
        return index < 0 ? doc : withDesign(doc, { technologies: technologies.filter((_, i) => i !== index) })
      }
      const next = typeof value === 'object'
        ? { id: technologies[index]?.id ?? id, capability, scope, choice: value.choice, decision: userDecision('confirmed') }
        : { id: technologies[index]?.id ?? id, capability, scope, decision: userDecision(value) }
      return withDesign(doc, {
        technologies: index < 0 ? [...technologies, next] : technologies.map((item, i) => (i === index ? next : item)),
      })
    },
  }
}

export interface ApplicationStructure {
  organization: ApplicationOrganization | 'unresolved' | 'delegated'
  modules: ApplicationModule[]
  dependencyRules: DependencyRule[]
  conventions: string[]
}

/** The application a component belongs to, if any. */
export function applicationOf(doc: CascadeDocument, nodeId: string): ApplicationDesign | undefined {
  return doc.design.applications.find(app => app.nodeIds.includes(nodeId))
}

/**
 * Sets how the application containing `nodeId` organizes its code, in one undo step. A component
 * outside every application gets a new application named after it. Rules that name a removed
 * module are dropped with it.
 */
export function setApplicationStructure(nodeId: string, structure: ApplicationStructure, newId: IdSource = createId): Command {
  const id = newId()
  return {
    label: 'Change project structure',
    apply(doc) {
      const node = findNode(doc, nodeId)
      if (!node) throw new CommandError('The component no longer exists.')
      const existing = applicationOf(doc, nodeId)
      const moduleIds = new Set(structure.modules.map(m => m.id))
      const { organization } = structure
      const chosen = organization !== 'unresolved' && organization !== 'delegated'
      const app: ApplicationDesign = {
        id: existing?.id ?? id,
        name: existing?.name ?? node.name,
        nodeIds: existing?.nodeIds ?? [nodeId],
        ...(chosen ? { organization } : {}),
        organizationDecision: userDecision(chosen ? 'confirmed' : organization),
        modules: structure.modules,
        dependencyRules: structure.dependencyRules.filter(rule => moduleIds.has(rule.fromModuleId) && moduleIds.has(rule.toModuleId)),
        conventions: structure.conventions,
      }
      const applications = existing
        ? doc.design.applications.map(item => (item.id === existing.id ? app : item))
        : [...doc.design.applications, app]
      return withDesign(doc, { applications })
    },
  }
}

export interface RequirementInput {
  requirement: string
  target?: QualityTarget
  mechanisms: string[]
  implementation: string[]
  verification: string[]
  decision: UserDecision
}

/**
 * The stored form of a requirement. Cascade never keeps a target the user has not confirmed, so
 * an unresolved or delegated requirement drops its target.
 */
function requirementFields(input: RequirementInput): Omit<QualityRequirement, 'id' | 'attribute' | 'scope'> {
  return {
    requirement: input.requirement.trim(),
    ...(input.target && input.decision === 'confirmed' ? { target: input.target } : {}),
    mechanisms: input.mechanisms,
    implementation: input.implementation,
    verification: input.verification,
    decision: userDecision(input.decision),
  }
}

export function addQualityRequirement(scope: DesignScope, attribute: QualityAttribute, input: RequirementInput, newId: IdSource = createId): { command: Command, requirementId: string } {
  const requirementId = newId()
  return {
    requirementId,
    command: {
      label: 'Add quality requirement',
      apply: doc => withDesign(doc, {
        qualityRequirements: [...doc.design.qualityRequirements, { id: requirementId, attribute, scope, ...requirementFields(input) }],
      }),
    },
  }
}

export function updateQualityRequirement(requirementId: string, input: RequirementInput): Command {
  return {
    label: 'Edit quality requirement',
    apply(doc) {
      const current = doc.design.qualityRequirements.find(r => r.id === requirementId)
      if (!current) throw new CommandError('The requirement no longer exists.')
      const next = { id: current.id, attribute: current.attribute, scope: current.scope, ...requirementFields(input) }
      return withDesign(doc, { qualityRequirements: doc.design.qualityRequirements.map(r => (r.id === requirementId ? next : r)) })
    },
  }
}

export function removeQualityRequirement(requirementId: string): Command {
  return {
    label: 'Remove quality requirement',
    apply(doc) {
      if (!doc.design.qualityRequirements.some(r => r.id === requirementId)) throw new CommandError('The requirement no longer exists.')
      return withDesign(doc, {
        qualityRequirements: doc.design.qualityRequirements.filter(r => r.id !== requirementId),
        decisions: doc.design.decisions.map(d => (d.relatedIds.includes(requirementId) ? { ...d, relatedIds: d.relatedIds.filter(id => id !== requirementId) } : d)),
      })
    },
  }
}

export interface PatternInput {
  purpose: string
  verification: string[]
  decision: UserDecision
}

/**
 * Opts a scope into an engineering pattern, or updates its purpose and verification. `null`
 * removes it. A scope uses each pattern at most once.
 */
export function setPattern(scope: DesignScope, pattern: EngineeringPattern, input: PatternInput | null, newId: IdSource = createId): Command {
  const id = newId()
  return {
    label: input ? `Use ${PATTERN_LABEL[pattern].toLowerCase()}` : `Remove ${PATTERN_LABEL[pattern].toLowerCase()}`,
    apply(doc) {
      const patterns = doc.design.patterns
      const index = patterns.findIndex(p => p.pattern === pattern && sameScope(p.scope, scope))
      if (!input) {
        if (index < 0) return doc
        const removed = patterns[index]!.id
        return withDesign(doc, {
          patterns: patterns.filter((_, i) => i !== index),
          decisions: doc.design.decisions.map(d => (d.relatedIds.includes(removed) ? { ...d, relatedIds: d.relatedIds.filter(r => r !== removed) } : d)),
        })
      }
      const next: PatternSelection = {
        id: patterns[index]?.id ?? id,
        pattern,
        scope,
        purpose: input.purpose.trim(),
        decision: userDecision(input.decision),
        verification: input.verification,
      }
      return withDesign(doc, { patterns: index < 0 ? [...patterns, next] : patterns.map((p, i) => (i === index ? next : p)) })
    },
  }
}

/** What the user does with the architecture style, and the provenance each choice records. */
export type StyleChoice
  = | { action: 'choose', style: ArchitectureStyle }
    | { action: 'confirm' }
    | { action: 'clear' }
    | { action: 'delegate' }

/**
 * Sets the style together with its provenance, so the two never disagree. Choosing a style or
 * confirming the current one records the user's decision; clearing leaves it unresolved; and
 * delegating leaves it to the coding agent, which also means no value.
 */
export function setStyle(choice: StyleChoice): Command {
  const labels = { choose: 'Choose architecture style', confirm: 'Confirm architecture style', clear: 'Clear architecture style', delegate: 'Leave architecture style to the coding agent' }
  return {
    label: labels[choice.action],
    apply(doc) {
      let style: ArchitectureStyle | null
      let decision: Decision
      switch (choice.action) {
        case 'choose':
          style = choice.style
          decision = { status: 'confirmed', source: 'user' }
          break
        case 'confirm':
          if (doc.style === null) throw new CommandError('There is no architecture style to confirm.')
          style = doc.style
          decision = { status: 'confirmed', source: 'user' }
          break
        case 'clear':
          style = null
          decision = { status: 'unresolved' }
          break
        case 'delegate':
          style = null
          decision = { status: 'delegated' }
          break
      }
      return { ...doc, style, design: { ...doc.design, system: { ...doc.design.system, styleDecision: decision } } }
    },
  }
}
