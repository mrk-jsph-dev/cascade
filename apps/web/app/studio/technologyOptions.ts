// Which technology capabilities apply to a component and which options the verified catalog offers
// for each. Options come only from the engine's catalog (dependency categories, target frameworks
// and deployment targets); nothing is suggested that the catalog does not list.
import type { CapabilityGroup, Node, TechnologySelection } from '@cascade/model'
import type { CatalogBundle, SupportStatus } from '~/engine/generation'
import { CAPABILITY_LABEL } from './designLabels'

export interface TechnologyOption {
  id: string
  label: string
  description: string
  /** Why the option cannot be chosen; undefined when it can. */
  disabledReason?: string
}

export interface CapabilityChoices {
  capability: CapabilityGroup
  label: string
  description: string
  options: TechnologyOption[]
  /** The option Cascade's catalog uses when nothing is chosen, shown as a hint only. */
  catalogDefault?: string
}

/** Catalog dependency category → the design capability it chooses. */
const CATEGORY_CAPABILITY: Record<string, CapabilityGroup> = {
  api: 'api-communication',
  gateway: 'api-communication',
  persistence: 'data-access',
  validation: 'validation',
  logging: 'observability',
  messaging: 'async-messaging',
  cache: 'cache',
}

/** Components Cascade's .NET catalog describes code for. */
const CODE_KINDS: ReadonlySet<Node['kind']> = new Set(['gateway', 'service', 'worker'])

function unavailable(status: SupportStatus, reason: string | undefined): string | undefined {
  if (status === 'supported' || status === 'recommended') return undefined
  return reason ?? (status === 'roadmap' ? 'Not supported yet.' : 'Not supported.')
}

/** Deployment-target mapping key for a component, as used in providers.json. */
export function hostingSemantics(node: Node): string | undefined {
  switch (node.kind) {
    case 'service':
    case 'worker':
    case 'gateway':
    case 'broker':
    case 'external':
      return node.kind
    case 'database': return `database:${node.spec.family}`
    case 'cache': return 'cache:redis-compatible'
    case 'trafficSource': return undefined
  }
}

/** The capabilities a component can record, in display order, with their catalog options. */
export function capabilitiesFor(node: Node, catalog: CatalogBundle): CapabilityChoices[] {
  const result: CapabilityChoices[] = []
  const deps = catalog.dependencies

  if (CODE_KINDS.has(node.kind)) {
    const frameworks = deps.targetFrameworks
    result.push({
      capability: 'language-framework',
      label: CAPABILITY_LABEL['language-framework'],
      description: 'C# on .NET; the release generated projects target.',
      options: frameworks.map(f => ({ id: f.id, label: `C# · ${f.label}`, description: f.note, disabledReason: f.status === 'blocked' ? f.note : unavailable(f.status, f.note) })),
      catalogDefault: frameworks.find(f => f.status === 'recommended')?.id,
    })
  }

  for (const category of deps.categories) {
    const capability = CATEGORY_CAPABILITY[category.id]
    if (!capability || !category.appliesTo.includes(node.kind)) continue
    result.push({
      capability,
      label: category.label,
      description: category.description,
      options: deps.options.filter(o => o.category === category.id).map(o => ({
        id: o.id,
        label: o.label,
        description: o.description,
        disabledReason: unavailable(o.status, o.reason),
      })),
      catalogDefault: category.defaultOption,
    })
  }

  const semantics = hostingSemantics(node)
  if (semantics) {
    const options = catalog.providers.targets.flatMap((target) => {
      const mapping = target.mappings.find(m => m.semantics === semantics)
      return mapping ? [{ id: target.id, label: target.label, description: mapping.label, disabledReason: unavailable(target.status, target.reason) }] : []
    })
    if (options.length > 0) {
      result.push({ capability: 'hosting', label: CAPABILITY_LABEL.hosting, description: 'Where this component runs.', options })
    }
  }
  return result
}

/** Label of a recorded choice; a value the catalog no longer lists is shown as it was stored. */
export function choiceLabel(choices: CapabilityChoices | undefined, choice: string): string {
  return choices?.options.find(o => o.id === choice)?.label ?? `${choice} (not in the catalog)`
}

export function selectionFor(selections: readonly TechnologySelection[], nodeId: string, capability: CapabilityGroup): TechnologySelection | undefined {
  return selections.find(s => s.capability === capability && s.scope.level === 'component' && s.scope.targetId === nodeId)
}
