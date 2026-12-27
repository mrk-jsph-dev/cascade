// The language a service, worker or gateway is written in, and what choosing another one does to the
// choices already recorded. The engine applies the same rule to find the language
// (Cascade.Catalog ComponentLanguage); both are checked against the shared cases in
// packages/model/fixtures/technology/component-languages.json.
import { createId, type CascadeDocument, type CloudService, type Node, type TechnologySelection } from '@cascade/model'
import type { CatalogBundle, HostingMapping } from '~/engine/catalog'
import type { Command, IdSource } from './commands'
import { setTechnology } from './designCommands'

/** Components whose code is written in a language the catalog covers. */
export const CODE_KINDS: ReadonlySet<Node['kind']> = new Set(['gateway', 'service', 'worker'])

const isOwn = (selection: TechnologySelection, nodeId: string) => selection.scope.level === 'component' && selection.scope.targetId === nodeId

function mappingOf(catalog: CatalogBundle, mappingId: string | undefined): HostingMapping | undefined {
  return mappingId === undefined ? undefined : catalog.providers.targets.flatMap(t => t.mappings).find(m => m.mappingId === mappingId)
}

/** Whether a hosting mapping suits a component; every mapping suits one whose language is open. */
export function hostingFits(mapping: HostingMapping, language: string | undefined): boolean {
  return !mapping.languages || language === undefined || mapping.languages.includes(language)
}

/**
 * The recorded runtime decides. Without one, the component's language-specific choices and hosting
 * decide when they all belong to one language, so a design that records EF Core but no runtime
 * counts as .NET. Undefined when the design does not settle it.
 */
export function languageOf(node: Node, doc: CascadeDocument, catalog: CatalogBundle): string | undefined {
  if (!CODE_KINDS.has(node.kind)) return undefined
  const { runtimes, options } = catalog.dependencies
  const own = doc.design.technologies.filter(t => isOwn(t, node.id))
  const runtime = own.filter(t => t.capability === 'language-framework').map(t => runtimes.find(r => r.id === t.choice)).find(r => r !== undefined)
  if (runtime) return runtime.language
  const implied = new Set<string>()
  for (const selection of own) {
    const option = options.find(o => o.id === selection.choice)
    if (option) implied.add(option.language)
  }
  for (const service of doc.design.delivery.services) {
    const languages = service.nodeIds.includes(node.id) ? mappingOf(catalog, service.mappingId)?.languages : undefined
    if (languages?.length === 1) implied.add(languages[0]!)
  }
  return implied.size === 1 ? [...implied][0] : undefined
}

/** What choosing a runtime clears and changes, for the message that follows it. */
export interface LanguageChangeEffect {
  /** Labels of the choices removed because they are for another language. */
  cleared: string[]
  /** The hosting that replaced one made for another language. */
  hosting?: { from: string, to: string }
}

/**
 * Records `runtimeId` for a component and drops what cannot be used from its language: options of
 * other languages are removed, and hosting made for another language becomes the plain mapping of
 * the same target, with its decision, scaling and access. Everything else stays.
 */
export function applyRuntime(doc: CascadeDocument, nodeId: string, runtimeId: string, catalog: CatalogBundle, technologyId: string): { doc: CascadeDocument, effect: LanguageChangeEffect } {
  const effect: LanguageChangeEffect = { cleared: [] }
  const scope = { level: 'component' as const, targetId: nodeId }
  const chosen = setTechnology(scope, 'language-framework', { choice: runtimeId }, () => technologyId).apply(doc)
  const language = catalog.dependencies.runtimes.find(r => r.id === runtimeId)?.language
  if (language === undefined) return { doc: chosen, effect }

  const technologies = chosen.design.technologies.filter((selection) => {
    const option = isOwn(selection, nodeId) ? catalog.dependencies.options.find(o => o.id === selection.choice) : undefined
    if (!option || option.language === language) return true
    effect.cleared.push(option.label)
    return false
  })
  const services = chosen.design.delivery.services.map((service): CloudService => {
    // A service that runs other components too is not this component's to change.
    if (service.nodeIds.length !== 1 || service.nodeIds[0] !== nodeId || !service.mappingId) return service
    for (const target of catalog.providers.targets) {
      const current = target.mappings.find(m => m.mappingId === service.mappingId)
      if (!current || hostingFits(current, language)) continue
      const next = target.mappings.find(m => m.semantics === current.semantics && hostingFits(m, language))
      if (!next) continue
      effect.hosting = { from: current.label, to: next.label }
      return { ...service, mappingId: next.mappingId }
    }
    return service
  })
  return { doc: { ...chosen, design: { ...chosen.design, technologies, delivery: { ...chosen.design.delivery, services } } }, effect }
}

/** Chooses a component's runtime as one undoable step (see applyRuntime). */
export function chooseRuntime(nodeId: string, runtimeId: string, catalog: CatalogBundle, newId: IdSource = createId): Command {
  const technologyId = newId()
  return {
    label: 'Choose language and framework',
    apply: doc => applyRuntime(doc, nodeId, runtimeId, catalog, technologyId).doc,
  }
}

function list(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
}

/** One sentence per effect, or undefined when the change touched nothing else. */
export function describeLanguageChange(effect: LanguageChangeEffect): string | undefined {
  const parts: string[] = []
  if (effect.cleared.length > 0) parts.push(`Cleared ${list(effect.cleared)}: not for this language.`)
  if (effect.hosting) parts.push(`Hosting changed from ${effect.hosting.from} to ${effect.hosting.to}.`)
  return parts.length > 0 ? parts.join(' ') : undefined
}
