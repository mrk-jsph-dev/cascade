import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import type { CascadeDocument } from '@cascade/model'
import type { TestedProfile } from '~/engine/generation'
import {
  applyProfile, clearOverrideOption, commandForImplementationFix, GLOBAL_SCOPE, removePackagePin, setDeploymentTarget,
  setImplementationOption, setInclude, setPackagePin,
} from '~/studio/implementationCommands'

const require = createRequire(import.meta.url)
const example = JSON.parse(readFileSync(require.resolve('@cascade/model/examples/ecommerce.cascade.json'), 'utf8')) as CascadeDocument

const PROFILE: TestedProfile = {
  id: 'controllers-dapper',
  label: 'Controllers and Dapper',
  description: '',
  options: [
    { category: 'api', option: 'controllers' },
    { category: 'persistence', option: 'dapper' },
    { category: 'logging', option: 'serilog' },
  ],
}

describe('implementation commands', () => {
  it('sets a global option once per category, in category order', () => {
    let doc = setImplementationOption(GLOBAL_SCOPE, 'persistence', 'dapper').apply(example)
    doc = setImplementationOption(GLOBAL_SCOPE, 'api', 'controllers').apply(doc)
    doc = setImplementationOption(GLOBAL_SCOPE, 'persistence', 'efcore').apply(doc)

    expect(doc.implementation.global.options).toEqual([
      { category: 'api', option: 'controllers' },
      { category: 'persistence', option: 'efcore' },
    ])
  })

  it('creates an override on demand and removes it once empty', () => {
    const overridden = setImplementationOption('n-orders', 'logging', 'serilog').apply(example)
    expect(overridden.implementation.overrides).toEqual([{ nodeId: 'n-orders', options: [{ category: 'logging', option: 'serilog' }], packageVersions: [] }])

    const reset = clearOverrideOption('n-orders', 'logging').apply(overridden)
    expect(reset.implementation.overrides).toEqual([])
  })

  it('rejects overrides of components that no longer exist', () => {
    expect(() => setImplementationOption('n-missing', 'logging', 'serilog').apply(example)).toThrow('no longer exists')
  })

  it('applies a profile globally and drops option overrides but keeps pins', () => {
    let doc = setImplementationOption('n-orders', 'api', 'minimal-apis').apply(example)
    doc = setPackagePin('n-payments', 'Dapper', '2.1.100').apply(doc)

    const applied = applyProfile(PROFILE, GLOBAL_SCOPE).apply(doc)

    expect(applied.implementation.global.options).toEqual(PROFILE.options)
    expect(applied.implementation.overrides).toEqual([{ nodeId: 'n-payments', options: [], packageVersions: [{ packageId: 'Dapper', version: '2.1.100' }] }])
  })

  it('applies a profile to one component for its categories only', () => {
    const applied = applyProfile(PROFILE, 'n-inventory', ['persistence', 'logging']).apply(example)

    expect(applied.implementation.overrides[0]!.options).toEqual([
      { category: 'logging', option: 'serilog' },
      { category: 'persistence', option: 'dapper' },
    ])
  })

  it('pins and unpins package versions, ignoring the case of package ids', () => {
    const pinned = setPackagePin(GLOBAL_SCOPE, 'Yarp.ReverseProxy', '2.3.0').apply(example)
    const replaced = setPackagePin(GLOBAL_SCOPE, 'yarp.reverseproxy', '2.3.0').apply(pinned)
    expect(replaced.implementation.global.packageVersions).toHaveLength(1)

    expect(removePackagePin(GLOBAL_SCOPE, 'YARP.ReverseProxy').apply(replaced).implementation.global.packageVersions).toEqual([])
  })

  it('toggles project parts and the deployment target', () => {
    expect(setInclude('devContainer', true).apply(example).implementation.global.include.devContainer).toBe(true)
    expect(setDeploymentTarget('aws').apply(example).implementation.deployment.target).toBe('aws')
    expect(() => setDeploymentTarget('mars')).toThrow('Unknown deployment target')
  })
})

describe('commandForImplementationFix', () => {
  const context = { profiles: [PROFILE], categoriesOf: () => ['api'] }

  it('maps engine fixes to commands', () => {
    const fix = { label: 'Apply Controllers and Dapper', command: 'applyProfile', arguments: { profileId: 'controllers-dapper', scope: 'n-orders' } }
    const doc = commandForImplementationFix(fix, context)!.apply(example)

    expect(doc.implementation.overrides).toEqual([{ nodeId: 'n-orders', options: [{ category: 'api', option: 'controllers' }], packageVersions: [] }])
  })

  it('returns null for unknown commands, profiles or malformed arguments', () => {
    expect(commandForImplementationFix({ label: '', command: 'applyProfile', arguments: { profileId: 'missing', scope: 'global' } }, context)).toBeNull()
    expect(commandForImplementationFix({ label: '', command: 'setDeploymentTarget', arguments: { target: 'mars' } }, context)).toBeNull()
    expect(commandForImplementationFix({ label: '', command: 'setImplementationOption', arguments: { scope: 'global' } }, context)).toBeNull()
    expect(commandForImplementationFix({ label: '', command: 'somethingElse', arguments: {} }, context)).toBeNull()
  })
})
