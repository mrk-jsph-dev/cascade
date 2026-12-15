// Commands that edit a document's implementation settings: options per category (globally or as
// a component override), pinned package versions, optional project parts and the deployment
// target. Like every command they are pure document transforms recorded for undo.
import type { CascadeDocument, Implementation as ImplementationSettings, IncludeOptions, NodeOverride, OptionChoice, PackagePin } from '@cascade/model'
import type { TestedProfile } from '~/engine/generation'
import { CommandError, type Command } from './commands'

/** "global", or the id of the component an override applies to. */
export type ImplementationScope = 'global' | (string & {})

export const GLOBAL_SCOPE = 'global'

type DeploymentTarget = ImplementationSettings['deployment']['target']

const DEPLOYMENT_TARGETS: readonly DeploymentTarget[] = ['local', 'azure', 'aws', 'gcp']

function withImplementation(doc: CascadeDocument, update: (implementation: ImplementationSettings) => ImplementationSettings): CascadeDocument {
  return { ...doc, implementation: update(doc.implementation) }
}

function withChoice(options: readonly OptionChoice[], category: string, option: string | null): OptionChoice[] {
  const others = options.filter(o => o.category !== category)
  return option === null ? others : [...others, { category, option }].toSorted((a, b) => a.category.localeCompare(b.category))
}

function withPin(pins: readonly PackagePin[], packageId: string, version: string | null): PackagePin[] {
  const others = pins.filter(p => p.packageId.toLowerCase() !== packageId.toLowerCase())
  return version === null ? others : [...others, { packageId, version }].toSorted((a, b) => a.packageId.localeCompare(b.packageId))
}

/** Updates a component's override, creating it on demand and removing it once it is empty. */
function withOverride(implementation: ImplementationSettings, nodeId: string, update: (override: NodeOverride) => NodeOverride): ImplementationSettings {
  const existing = implementation.overrides.find(o => o.nodeId === nodeId) ?? { nodeId, options: [], packageVersions: [] }
  const next = update(existing)
  const others = implementation.overrides.filter(o => o.nodeId !== nodeId)
  const overrides = next.options.length === 0 && next.packageVersions.length === 0 ? others : [...others, next]
  return { ...implementation, overrides: overrides.toSorted((a, b) => a.nodeId.localeCompare(b.nodeId)) }
}

function requireNode(doc: CascadeDocument, nodeId: string): void {
  if (!doc.nodes.some(n => n.id === nodeId)) throw new CommandError('The component no longer exists.')
}

export function setImplementationOption(scope: ImplementationScope, category: string, option: string, label = 'Change implementation option'): Command {
  return {
    label,
    apply: doc => withImplementation(doc, (implementation) => {
      if (scope === GLOBAL_SCOPE) return { ...implementation, global: { ...implementation.global, options: withChoice(implementation.global.options, category, option) } }
      requireNode(doc, scope)
      return withOverride(implementation, scope, o => ({ ...o, options: withChoice(o.options, category, option) }))
    }),
  }
}

/** Removes a component's override of one category, so it inherits the global choice again. */
export function clearOverrideOption(nodeId: string, category: string, label = 'Reset to the global choice'): Command {
  return {
    label,
    apply: doc => withImplementation(doc, implementation => withOverride(implementation, nodeId, o => ({ ...o, options: withChoice(o.options, category, null) }))),
  }
}

/**
 * Applies a tested profile. Globally it replaces every global option and drops the components'
 * option overrides (pins are kept); on a component it overrides the given categories only.
 */
export function applyProfile(profile: TestedProfile, scope: ImplementationScope, categories?: readonly string[], label = `Apply ${profile.label}`): Command {
  return {
    label,
    apply: doc => withImplementation(doc, (implementation) => {
      if (scope === GLOBAL_SCOPE) {
        return {
          ...implementation,
          global: { ...implementation.global, options: profile.options.map(o => ({ ...o })) },
          overrides: implementation.overrides
            .map(o => ({ ...o, options: [] }))
            .filter(o => o.packageVersions.length > 0),
        }
      }

      requireNode(doc, scope)
      const chosen = profile.options.filter(o => categories?.includes(o.category) ?? true)
      return withOverride(implementation, scope, o => ({ ...o, options: chosen.reduce((options, c) => withChoice(options, c.category, c.option), o.options) }))
    }),
  }
}

export function setPackagePin(scope: ImplementationScope, packageId: string, version: string, label = `Pin ${packageId} ${version}`): Command {
  return {
    label,
    apply: doc => withImplementation(doc, (implementation) => {
      if (scope === GLOBAL_SCOPE) return { ...implementation, global: { ...implementation.global, packageVersions: withPin(implementation.global.packageVersions, packageId, version) } }
      requireNode(doc, scope)
      return withOverride(implementation, scope, o => ({ ...o, packageVersions: withPin(o.packageVersions, packageId, version) }))
    }),
  }
}

export function removePackagePin(scope: ImplementationScope, packageId: string, label = `Use the catalog version of ${packageId}`): Command {
  return {
    label,
    apply: doc => withImplementation(doc, (implementation) => {
      if (scope === GLOBAL_SCOPE) return { ...implementation, global: { ...implementation.global, packageVersions: withPin(implementation.global.packageVersions, packageId, null) } }
      return withOverride(implementation, scope, o => ({ ...o, packageVersions: withPin(o.packageVersions, packageId, null) }))
    }),
  }
}

export function setInclude(key: keyof IncludeOptions, value: boolean): Command {
  return {
    label: value ? 'Include project part' : 'Leave out project part',
    apply: doc => withImplementation(doc, implementation => ({
      ...implementation,
      global: { ...implementation.global, include: { ...implementation.global.include, [key]: value } },
    })),
  }
}

export function setDeploymentTarget(target: string, label = 'Change deployment target'): Command {
  if (!DEPLOYMENT_TARGETS.includes(target as DeploymentTarget)) throw new CommandError(`Unknown deployment target ${target}.`)
  return {
    label,
    apply: doc => withImplementation(doc, implementation => ({ ...implementation, deployment: { ...implementation.deployment, target: target as DeploymentTarget } })),
  }
}

export function setCatalogVersion(version: string, label = `Use catalog ${version}`): Command {
  return { label, apply: doc => withImplementation(doc, implementation => ({ ...implementation, catalogVersion: version })) }
}

/**
 * Maps the compatibility fixes (Cascade.Validation FixCommands) to commands. applyProfile needs
 * the catalog's profiles, and on a component the categories relevant to it.
 */
export function commandForImplementationFix(
  fix: { label: string, command: string, arguments: Record<string, string> },
  context: { profiles: readonly TestedProfile[], categoriesOf: (nodeId: string) => readonly string[] },
): Command | null {
  const a = fix.arguments
  switch (fix.command) {
    case 'setImplementationOption':
      return a.scope && a.category && a.option ? setImplementationOption(a.scope, a.category, a.option, fix.label) : null
    case 'clearOverrideOption':
      return a.nodeId && a.category ? clearOverrideOption(a.nodeId, a.category, fix.label) : null
    case 'applyProfile': {
      const profile = context.profiles.find(p => p.id === a.profileId)
      if (!profile || !a.scope) return null
      return applyProfile(profile, a.scope, a.scope === GLOBAL_SCOPE ? undefined : context.categoriesOf(a.scope), fix.label)
    }
    case 'setPackagePin':
      return a.scope && a.packageId && a.version ? setPackagePin(a.scope, a.packageId, a.version, fix.label) : null
    case 'removePackagePin':
      return a.scope && a.packageId ? removePackagePin(a.scope, a.packageId, fix.label) : null
    case 'setDeploymentTarget':
      return a.target && DEPLOYMENT_TARGETS.includes(a.target as DeploymentTarget) ? setDeploymentTarget(a.target, fix.label) : null
    case 'setCatalogVersion':
      return a.version ? setCatalogVersion(a.version, fix.label) : null
    default:
      return null
  }
}
