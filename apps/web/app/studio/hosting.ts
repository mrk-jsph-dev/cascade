// Which cloud services can run a component. The provider catalog decides: its hosting mappings come
// first, since they know languages and brokers, then the other services that name the component's kind.
import type { CascadeDocument, CloudService, Node } from '@cascade/model'
import type { CatalogBundle, DeploymentTargetEntry } from '~/engine/catalog'
import { hostingFits, languageOf } from './componentLanguage'
import { hostingSemantics } from './technologyOptions'

/** Components that run somewhere: everything except traffic sources and external systems. */
export function hostableNodes(doc: CascadeDocument): Node[] {
  return doc.nodes.filter(node => node.kind !== 'trafficSource' && node.kind !== 'external')
}

export interface HostingOption {
  mappingId: string
  label: string
  container: boolean
  /** Technology choices the service is not suggested for. */
  notFor?: string[]
}

/** The catalog's hosting choices for `node` on `target`, matched by the component's semantics and language. */
export function hostingOptions(node: Node, target: DeploymentTargetEntry | undefined, language?: string): HostingOption[] {
  if (!target) return []
  // The described kinds have no variants, so the catalog keys them by kind.
  const semantics = hostingSemantics(node) ?? node.kind
  const mapped = target.mappings.filter(mapping => mapping.semantics === semantics)
  const known = new Set(mapped.map(m => m.mappingId))
  return [
    ...mapped.filter(mapping => hostingFits(mapping, language)),
    // A mapping left out for its language stays out; the services list does not know languages.
    ...(target.services ?? []).filter(s => s.runs?.includes(semantics) && !known.has(s.id)).map(({ id, label, container }) => ({ mappingId: id, label, container, notFor: undefined })),
  ].map(({ mappingId, label, container, notFor }) => ({ mappingId, label, container: container ?? false, ...(notFor ? { notFor } : {}) }))
}

/** Components that serve HTTP get an access choice; brokers, databases and caches do not. */
export function takesIngress(node: Node): boolean {
  return node.kind === 'service' || node.kind === 'worker' || node.kind === 'gateway'
}

/** The access a new host starts with: the gateway faces the internet, the rest stay internal. */
export function defaultIngress(node: Node): NonNullable<CloudService['ingress']> {
  if (node.kind === 'gateway') return 'external'
  return node.kind === 'worker' ? 'none' : 'internal'
}

/** Technology choices recorded for the component itself. */
function recorded(node: Node, doc: CascadeDocument): string[] {
  return doc.design.technologies.flatMap(t => (t.scope.level === 'component' && t.scope.targetId === node.id && t.choice ? [t.choice] : []))
}

/**
 * The service to suggest: the one the Technology tab already names when this cloud offers it, else
 * the first that suits the component. Nothing when the tab names another vendor's product, which a
 * choice of cloud does not replace.
 */
export function matchFor(node: Node, doc: CascadeDocument, target: DeploymentTargetEntry, catalog: CatalogBundle): HostingOption | undefined {
  const choices = recorded(node, doc)
  const options = hostingOptions(node, target, languageOf(node, doc, catalog)).filter(o => !o.notFor?.some(id => choices.includes(id)))
  const named = options.find(o => choices.includes(o.mappingId))
  if (named) return named
  const services = catalog.dependencies.componentChoices.filter(g => g.capability !== 'language-framework').flatMap(g => g.options)
  return services.some(o => choices.includes(o.id) && o.cloud === undefined) ? undefined : options[0]
}
