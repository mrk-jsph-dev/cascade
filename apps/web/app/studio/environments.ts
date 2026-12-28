// The design's environments: the rules for their names, and what refers to them.
import type { Delivery, DeliveryEnvironment } from '@cascade/model'
import type { Command } from './commands'
import { displayName } from './fieldRules'

export const MAX_ENVIRONMENTS = 8

/** `delivery` with these environments, without references to the ones removed. */
export function withEnvironments(delivery: Delivery, environments: DeliveryEnvironment[]): Delivery {
  const ids = new Set(environments.map(e => e.id))
  return {
    ...delivery,
    environments,
    services: delivery.services.map(s => (s.environments.every(e => ids.has(e.environmentId)) ? s : { ...s, environments: s.environments.filter(e => ids.has(e.environmentId)) })),
    pipeline: {
      ...delivery.pipeline,
      stages: delivery.pipeline.stages.map((stage) => {
        if (stage.environmentId === undefined || ids.has(stage.environmentId)) return stage
        const { environmentId: _gone, ...rest } = stage
        return rest
      }),
    },
  }
}

export function setEnvironments(environments: readonly DeliveryEnvironment[]): Command {
  return {
    label: 'Change environments',
    apply: doc => ({ ...doc, design: { ...doc.design, delivery: withEnvironments(doc.design.delivery, [...environments]) } }),
  }
}

/** Environment names that cannot be used, by environment id. */
export function environmentProblems(environments: readonly DeliveryEnvironment[]): Map<string, string> {
  const problems = new Map<string, string>()
  const names = new Set<string>()
  for (const env of environments) {
    const name = env.name.trim()
    const message = displayName(name) ?? (names.has(name.toLowerCase()) ? 'Another environment already uses this name.' : null)
    if (message) problems.set(env.id, message)
    names.add(name.toLowerCase())
  }
  return problems
}
