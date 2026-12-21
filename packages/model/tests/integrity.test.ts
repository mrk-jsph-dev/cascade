import { describe, expect, it } from 'vitest'
import { checkIntegrity, validateDocumentSchema, type CascadeDocument } from '../src'
import { readDocument } from './helpers'

const design = (): CascadeDocument => readDocument('fixtures/design.cascade.json')

function issuesAfter(edit: (doc: CascadeDocument) => void): string[] {
  const doc = design()
  edit(doc)
  return checkIntegrity(doc).map(issue => `${issue.path}: ${issue.message}`)
}

describe('design integrity', () => {
  it('accepts a document that uses every design record and draft connections', async () => {
    const doc = design()
    expect(await validateDocumentSchema(doc)).toMatchObject({ valid: true })
    expect(checkIntegrity(doc)).toEqual([])
  })

  it('keeps the style and its provenance consistent', () => {
    expect(issuesAfter(doc => (doc.style = 'microservices'))).toEqual([
      '/design/system/styleDecision/status: A unresolved decision cannot have a value.',
    ])
    expect(issuesAfter(doc => (doc.design.system.styleDecision = { status: 'confirmed', source: 'user' }))).toEqual([
      '/design/system/styleDecision/status: A confirmed decision needs a value.',
    ])
  })

  it.each([
    [{ status: 'confirmed', source: 'default' }, '/source: A confirmed decision must come from the user or an accepted recommendation.'],
    [{ status: 'confirmed', source: 'inherited' }, '/source: A confirmed decision must come from the user or an accepted recommendation.'],
    [{ status: 'proposed', source: 'user' }, '/source: A proposed decision must say whether it was inherited, defaulted or recommended.'],
    [{ status: 'proposed' }, '/source: A proposed decision must say whether it was inherited, defaulted or recommended.'],
    [{ status: 'unresolved', source: 'default' }, '/source: A unresolved decision has no source.'],
    [{ status: 'delegated', source: 'user' }, '/source: A delegated decision has no source.'],
  ] as const)('rejects decision provenance %j', (decision, message) => {
    expect(issuesAfter(doc => (doc.design.technologies[0]!.decision = { ...decision }))).toContain(`/design/technologies/0/decision${message}`)
  })

  it('requires a technology choice exactly when the decision carries a value', () => {
    expect(issuesAfter(doc => (delete doc.design.technologies[0]!.choice))).toEqual([
      '/design/technologies/0/decision/status: A proposed decision needs a value.',
    ])
    expect(issuesAfter(doc => (doc.design.technologies[2]!.choice = 'OpenTelemetry'))).toEqual([
      '/design/technologies/2/decision/status: A unresolved decision cannot have a value.',
    ])
  })

  it('accepts a quality target only as confirmed user input', () => {
    expect(issuesAfter(doc => (doc.design.qualityRequirements[0]!.decision = { status: 'proposed', source: 'recommendation' }))).toEqual([
      '/design/qualityRequirements/0/target: A quality target must be confirmed by the user.',
    ])
    expect(issuesAfter(doc => (doc.design.qualityRequirements[0]!.decision = { status: 'confirmed', source: 'recommendation' }))).toEqual([
      '/design/qualityRequirements/0/target: A quality target must be confirmed by the user.',
    ])
  })

  it('resolves scopes against applications, components and connections', () => {
    expect(issuesAfter((doc) => {
      doc.design.technologies[0]!.scope = { level: 'component', targetId: 'missing' }
      doc.design.patterns[0]!.scope = { level: 'connection' }
      doc.design.patterns[1]!.scope = { level: 'application', targetId: 'n-svc' }
      doc.design.qualityRequirements[1]!.scope = { level: 'system', targetId: 'n-svc' }
    })).toEqual([
      '/design/technologies/0/scope/targetId: The component "missing" does not exist.',
      '/design/patterns/0/scope: A connection scope must name its target.',
      '/design/patterns/1/scope/targetId: The application "n-svc" does not exist.',
      '/design/qualityRequirements/1/scope/targetId: A system scope has no target.',
    ])
  })

  it('checks applications, modules and dependency rules', () => {
    expect(issuesAfter((doc) => {
      const [orders, edge] = doc.design.applications
      edge!.nodeIds = ['n-svc', 'n-gone']
      orders!.dependencyRules.push({ id: 'r-3', fromModuleId: 'm-intake', toModuleId: 'm-other', rule: 'allowed' })
      orders!.dependencyRules.push({ id: 'r-4', fromModuleId: 'm-intake', toModuleId: 'm-intake', rule: 'forbidden' })
      delete orders!.organization
    })).toEqual([
      '/design/applications/0/organizationDecision/status: A confirmed decision needs a value.',
      '/design/applications/0/dependencyRules/2/toModuleId: Module "m-other" does not exist in this application.',
      '/design/applications/0/dependencyRules/3: A dependency rule needs two different modules.',
      '/design/applications/1/nodeIds/0: Node "n-svc" belongs to more than one application.',
      '/design/applications/1/nodeIds/1: Node "n-gone" does not exist.',
    ])
  })

  it('keeps design item ids unique across collections and resolves decision references', () => {
    expect(issuesAfter((doc) => {
      doc.design.constraints[0]!.id = 't-db'
      doc.design.decisions[0]!.relatedIds.push('nowhere')
      doc.design.components.push({ nodeId: 'n-svc', responsibilities: [] })
    })).toEqual([
      '/design/components/2/nodeId: Node "n-svc" is described twice.',
      '/design/constraints/0/id: Duplicate design item id "t-db".',
      '/design/decisions/0/relatedIds/3: "nowhere" is not a component, connection or design item.',
    ])
  })

  it('keeps draft connections out of simulation faults and operation steps', () => {
    expect(issuesAfter((doc) => {
      doc.simulation.scenarios[0]!.faults.push({ type: 'partition', id: 'f-draft', edgeId: 'e-draft', startMs: 0, durationMs: 1000 })
    })).toContainEqual(expect.stringMatching(/faults\/\d+: Edge "e-draft" is a draft connection, which is not simulated\./))
    const doc = design()
    const service = doc.nodes.find(node => node.id === 'n-svc')!
    if (service.kind !== 'service') throw new Error('fixture changed')
    service.spec.operations[0]!.steps.push({ type: 'query', edgeId: 'e-draft', mode: 'read' })
    expect(checkIntegrity(doc).map(issue => issue.message)).toContain('Edge "e-draft" is not a persistence edge from this node.')
  })
})

describe('delivery integrity', () => {
  const delivery = (): CascadeDocument => readDocument('fixtures/readiness/delivery.cascade.json')
  const after = (edit: (doc: CascadeDocument) => void): string[] => {
    const doc = delivery()
    edit(doc)
    return checkIntegrity(doc).map(issue => `${issue.path}: ${issue.message}`)
  }

  it('accepts a complete delivery design', async () => {
    const doc = delivery()
    expect(await validateDocumentSchema(doc)).toMatchObject({ valid: true })
    expect(checkIntegrity(doc)).toEqual([])
  })

  it('keeps the target and platform consistent with their decisions', () => {
    expect(after((doc) => {
      delete doc.design.delivery.target
      delete doc.design.delivery.pipeline.platform
    })).toEqual([
      '/design/delivery/targetDecision/status: A confirmed decision needs a value.',
      '/design/delivery/pipeline/platformDecision/status: A confirmed decision needs a value.',
    ])
  })

  it('resolves hosting to existing components, once each, with ordered replica bounds', () => {
    expect(after((doc) => {
      const [first, second] = doc.design.delivery.resources
      first!.nodeId = 'n-missing'
      second!.nodeId = 'n-delivery'
      second!.scaling = { minReplicas: 4, maxReplicas: 2 }
      doc.design.delivery.resources[3]!.decision = { status: 'unresolved' }
    })).toEqual([
      '/design/delivery/resources/0/nodeId: Node "n-missing" does not exist.',
      '/design/delivery/resources/1/scaling: The minimum replica count is above the maximum.',
      '/design/delivery/resources/2/nodeId: Node "n-delivery" has more than one hosting entry.',
      '/design/delivery/resources/3/decision/status: A unresolved decision cannot have a value.',
    ])
  })

  it('resolves stage dependencies and environments, and keeps commands to custom steps', () => {
    expect(after((doc) => {
      const stages = doc.design.delivery.pipeline.stages
      stages[0]!.dependsOn = ['st-build']
      stages[1]!.dependsOn = ['st-missing', 'st-build', 'st-build']
      stages[3]!.environmentId = 'env-missing'
      stages[4]!.steps[0]!.command = 'echo hi'
      delete stages[4]!.steps[3]!.command
      doc.design.delivery.environments[1]!.id = 'env-dev'
    })).toEqual([
      '/design/delivery/environments/1/id: Duplicate environment id "env-dev".',
      '/design/delivery/pipeline/stages/0/dependsOn/0: A stage cannot wait for itself.',
      '/design/delivery/pipeline/stages/1/dependsOn/0: Stage "st-missing" does not exist.',
      '/design/delivery/pipeline/stages/1/dependsOn: A stage lists the same dependency twice.',
      '/design/delivery/pipeline/stages/3/environmentId: Environment "env-missing" does not exist.',
      '/design/delivery/pipeline/stages/4/environmentId: Environment "env-prod" does not exist.',
      '/design/delivery/pipeline/stages/4/steps/0/command: Only a custom step has a command.',
      '/design/delivery/pipeline/stages/4/steps/3/command: A custom step needs a command.',
    ])
  })
})
