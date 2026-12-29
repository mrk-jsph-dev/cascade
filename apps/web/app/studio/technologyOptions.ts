// Which technology capabilities apply to a component and which options the verified catalog offers
// for each. Options come only from the engine's catalog (runtimes, dependency categories and
// deployment targets); nothing is suggested that the catalog does not list. The options of a
// service, worker or gateway follow its language.
import type { CapabilityGroup, CascadeDocument, Node, TechnologySelection } from '@cascade/model'
import { shallowRef } from 'vue'
import type { CatalogBundle, CatalogOption, SupportStatus } from '~/engine/catalog'
import { CODE_KINDS, hostingFits, languageOf } from './componentLanguage'
import { CAPABILITY_LABEL } from './designLabels'

/** Whether Basics lists every technology choice. Once asked for, it does for every component of this visit. */
export const everyChoiceListed = shallowRef(false)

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
  /** The date the options and their sources were last checked, when the catalog records one. */
  verifiedOn?: string
  /** The options depend on the component's language, which the design does not settle yet. */
  needsLanguage?: boolean
  /** Labels of catalog options left out because they are for another language, by id. */
  otherLanguages?: ReadonlyMap<string, string>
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

/** The oldest check date of `options`; undefined when any of them has none. */
function oldestCheck(options: ReadonlyArray<{ verifiedOn?: string }>): string | undefined {
  const dates = options.map(o => o.verifiedOn)
  return dates.every(d => d !== undefined) ? dates.sort()[0] : undefined
}

const FAMILY_LABEL: Record<string, string> = { postgresql: 'PostgreSQL', sqlserver: 'SQL Server' }

/** Why an option cannot be used with a database this component connects to; undefined when it can. */
function databaseReason(option: CatalogOption, node: Node, doc: CascadeDocument | undefined): string | undefined {
  if (!option.databases || !doc) return undefined
  const connected = new Set(doc.edges.filter(e => e.kind === 'persistence' && e.source.nodeId === node.id).map(e => e.target.nodeId))
  const missing = doc.nodes.flatMap(n => (n.kind === 'database' && connected.has(n.id) && !option.databases!.includes(n.spec.family) ? [n.spec.family] : []))[0]
  return missing ? `Does not support ${FAMILY_LABEL[missing] ?? missing}. ${option.databasesNote ?? ''}`.trim() : undefined
}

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

/**
 * Whether a service or worker capability matters for this component in this design. API style and
 * request validation need requests coming in, data access a database, messaging a broker and the
 * cache client a cache, so those rows appear once the component is connected that way (or a
 * choice is already recorded). Without a document every row applies.
 */
function relevant(capability: CapabilityGroup, node: Node, doc: CascadeDocument | undefined): boolean {
  if (!doc) return true
  if (doc.design.technologies.some(t => t.capability === capability && t.scope.level === 'component' && t.scope.targetId === node.id)) return true
  const outgoing = doc.edges.filter(e => e.source.nodeId === node.id)
  const incoming = doc.edges.filter(e => e.target.nodeId === node.id)
  switch (capability) {
    case 'api-communication':
    case 'validation': {
      const operations = node.kind === 'service' ? node.spec.operations : []
      return incoming.some(e => e.kind === 'http') || operations.some(o => o.trigger.type === 'http')
    }
    case 'data-access': return outgoing.some(e => e.kind === 'persistence')
    case 'async-messaging': return outgoing.some(e => e.kind === 'publish') || incoming.some(e => e.kind === 'consume')
    case 'cache': return outgoing.some(e => e.kind === 'cache')
    default: return true
  }
}

/**
 * The capabilities a component can record, in display order, with their catalog options. With the
 * document, service and worker rows that need a connection appear only once it exists.
 */
export function capabilitiesFor(node: Node, catalog: CatalogBundle, doc?: CascadeDocument): CapabilityChoices[] {
  const result: CapabilityChoices[] = []
  const language = doc && languageOf(node, doc, catalog)
  const deps = catalog.dependencies

  if (CODE_KINDS.has(node.kind)) {
    result.push({
      capability: 'language-framework',
      label: CAPABILITY_LABEL['language-framework'],
      description: 'The language and runtime the component is written for. Its other options follow this choice.',
      verifiedOn: oldestCheck(deps.runtimes),
      // Each language's recommended version comes first, so every language shows before older versions.
      options: [...deps.runtimes.filter(r => r.status === 'recommended'), ...deps.runtimes.filter(r => r.status !== 'recommended')].map(r => ({ id: r.id, label: r.label, description: r.note, disabledReason: unavailable(r.status, r.note) })),
    })
  }

  for (const category of deps.categories) {
    const capability = CATEGORY_CAPABILITY[category.id]
    if (!capability || !category.appliesTo.includes(node.kind) || !relevant(capability, node, doc)) continue
    const all = deps.options.filter(o => o.category === category.id)
    const fitting = all.filter(o => o.language === language)
    result.push({
      capability,
      label: category.label,
      description: category.description,
      options: fitting.map(o => ({
        id: o.id,
        label: o.label,
        description: o.description,
        disabledReason: unavailable(o.status, o.reason) ?? databaseReason(o, node, doc),
      })),
      otherLanguages: new Map(all.filter(o => o.language !== language).map(o => [o.id, o.label])),
      ...(language === undefined ? { needsLanguage: true } : { catalogDefault: category.defaults[language], verifiedOn: oldestCheck(fitting) }),
    })
  }

  for (const group of deps.componentChoices ?? []) {
    if (!group.appliesTo.includes(node.kind)) continue
    result.push({
      capability: group.capability as CapabilityGroup,
      label: group.label,
      description: group.description,
      verifiedOn: group.verifiedOn,
      options: group.options.map(o => ({ id: o.id, label: o.label, description: o.description, disabledReason: unavailable(o.status, o.reason) })),
    })
  }

  const semantics = hostingSemantics(node)
  if (semantics) {
    const options = catalog.providers.targets.flatMap((target) => {
      const mappings = target.mappings.filter(m => m.semantics === semantics && hostingFits(m, language))
      // An open language says nothing about the host, so the mapping for any container describes it.
      const mapping = (language === undefined ? mappings.find(m => !m.languages) : undefined) ?? mappings[0]
      return mapping ? [{ id: target.id, label: target.label, description: mapping.label, disabledReason: unavailable(target.status, target.reason) }] : []
    })
    if (options.length > 0) {
      // Someone else runs an external API; the only hosting choice is what stands in for it locally.
      result.push(node.kind === 'external'
        ? { capability: 'hosting', label: 'Local stand-in', description: 'Someone else runs this service. For local development it is replaced by a stub.', options }
        : { capability: 'hosting', label: CAPABILITY_LABEL.hosting, description: 'Where this component runs.', options })
    }
  }
  return result
}

/** Label of a recorded choice; a value the catalog no longer lists is shown as it was stored. */
export function choiceLabel(choices: CapabilityChoices | undefined, choice: string): string {
  const label = choices?.options.find(o => o.id === choice)?.label
  if (label) return label
  const other = choices?.otherLanguages?.get(choice)
  if (other) return choices?.needsLanguage ? other : `${other} (for another language)`
  return `${choice} (not in the catalog)`
}

export function selectionFor(selections: readonly TechnologySelection[], nodeId: string, capability: CapabilityGroup): TechnologySelection | undefined {
  return selections.find(s => s.capability === capability && s.scope.level === 'component' && s.scope.targetId === nodeId)
}
