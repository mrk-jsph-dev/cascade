import { readFileSync } from 'node:fs'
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

  it('keeps draft connections out of operation steps', () => {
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

  it('runs each existing component on one service at most, with ordered replica bounds', () => {
    expect(after((doc) => {
      const { services } = doc.design.delivery
      services[0]!.nodeIds = ['n-missing']
      services[1]!.nodeIds = ['n-delivery']
      services[1]!.scaling = { minReplicas: 4, maxReplicas: 2 }
      services[3]!.decision = { status: 'unresolved' }
    })).toEqual([
      '/design/delivery/services/0/nodeIds/0: Node "n-missing" does not exist.',
      '/design/delivery/services/1/scaling: The minimum replica count is above the maximum.',
      '/design/delivery/services/2/nodeIds/0: Node "n-delivery" runs on more than one service.',
      '/design/delivery/services/3/decision/status: A unresolved decision cannot have a value.',
    ])
  })

  it('accepts a service of the user\'s own that runs nothing, and connections between services', async () => {
    const doc = delivery()
    const cloud = doc.design.delivery
    cloud.services.push({ id: 's-dns', name: 'DNS', customService: 'Our DNS provider', decision: { status: 'confirmed', source: 'user' }, nodeIds: [], notes: 'Kept as it is.', environments: [{ environmentId: 'env-prod', used: true, size: 'Two zones' }] })
    cloud.connections.push({ id: 'c-1', from: 's-dns', to: cloud.services[0]!.id, label: 'names' })
    doc.pages.push({ id: 'cloud', name: 'Cloud', layout: { nodes: [], services: [{ serviceId: 's-dns', x: 0, y: 0 }], groups: [], viewport: { x: 0, y: 0, zoom: 1 } }, annotations: [
      { id: 'a1', shape: 'arrow', points: [{ x: 0, y: 0 }, { x: 10, y: 10 }], text: '', start: { kind: 'service', id: 's-dns' } },
    ] })
    expect(await validateDocumentSchema(doc)).toMatchObject({ valid: true })
    expect(checkIntegrity(doc)).toEqual([])
  })

  it('reports services, connections and their places that do not fit together', () => {
    expect(after((doc) => {
      const cloud = doc.design.delivery
      cloud.services.push({ id: 's-x', mappingId: 'azure-service-bus', customService: 'Mine', decision: { status: 'confirmed', source: 'user' }, nodeIds: [], groupId: 'g-missing', environments: [
        { environmentId: 'env-missing', used: false }, { environmentId: 'env-prod', used: true, scaling: { minReplicas: 3, maxReplicas: 1 } }, { environmentId: 'env-prod', used: true },
      ] })
      const s = cloud.services.length - 1
      expect(s).toBeGreaterThan(0)
      cloud.connections.push({ id: 'c-1', from: 's-x', to: 's-x' }, { id: 'c-1', from: 's-gone', to: 's-x' })
      const layout = { nodes: [], groups: [], viewport: { x: 0, y: 0, zoom: 1 } }
      doc.pages.push(
        { id: 'p-1', name: 'One', layout: { ...layout, nodes: [{ nodeId: 'n-delivery', x: 0, y: 0 }], services: [{ serviceId: 's-x', x: 0, y: 0 }, { serviceId: 's-x', x: 1, y: 1 }, { serviceId: 's-gone', x: 0, y: 0 }] }, annotations: [
          { id: 'a1', shape: 'arrow', points: [{ x: 0, y: 0 }, { x: 10, y: 10 }], text: '', start: { kind: 'service', id: 's-other' } },
        ] },
        { id: 'p-2', name: 'Two', layout, annotations: [] },
        { id: 'p-3', name: 'Three', layout: { ...layout, services: [] }, annotations: [] },
      )
    }).map(issue => issue.replace(/delivery\/services\/\d+\//, 'delivery/services/N/').replace(/^\/pages\/\d+/, '/pages/N')).sort((a, b) => Number(a.startsWith('/pages')) - Number(b.startsWith('/pages')))).toEqual([
      '/design/delivery/services/N/customService: A service is either from the catalog or your own, not both.',
      '/design/delivery/services/N/groupId: Group "g-missing" does not exist.',
      '/design/delivery/services/N/environments/0/environmentId: Environment "env-missing" does not exist.',
      '/design/delivery/services/N/environments/1/scaling: The minimum replica count is above the maximum.',
      '/design/delivery/services/N/environments/2/environmentId: Environment "env-prod" is listed twice.',
      '/design/delivery/connections/1/id: Duplicate cloud connection id "c-1".',
      '/design/delivery/connections/0/to: A service cannot connect to itself.',
      '/design/delivery/connections/1/from: Cloud service "s-gone" does not exist.',
      '/pages/N/layout/services/1/serviceId: Cloud service "s-x" is positioned twice.',
      '/pages/N/layout/services/2/serviceId: Cloud service "s-gone" does not exist.',
      '/pages/N/annotations/0/start: Cloud service "s-other" is not on this page.',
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

  it('keeps build tools to the setup, build, test and audit steps', () => {
    expect(after((doc) => {
      const steps = doc.design.delivery.pipeline.stages[0]!.steps
      steps[0]!.tool = 'npm'
      steps.push({ id: 'st-shared', action: 'build' }, { id: 'st-fine', action: 'test', tool: 'maven' })
    })).toEqual([
      '/design/delivery/pipeline/stages/0/steps/0/tool: Only the setup, build, test and audit steps have a build tool.',
      '/design/delivery/pipeline/stages/0/steps/3/tool: This step needs a build tool.',
    ])
  })
})

describe('page integrity', () => {
  const planning = { id: 'notes', name: 'Notes', layout: { nodes: [], groups: [], viewport: { x: 0, y: 0, zoom: 1 } }, annotations: [] }

  it('accepts several pages, shared components and every annotation shape', async () => {
    const doc = design()
    const overview = doc.pages[0]!
    doc.pages.push(
      { ...structuredClone(overview), id: 'detail', name: 'Detail', layout: { ...overview.layout, nodes: overview.layout.nodes.slice(0, 1), groups: [] } },
      {
        ...planning,
        annotations: [
          { id: 'r', shape: 'rectangle', x: 0, y: 0, width: 80, height: 40, text: 'Box', color: 'blue' },
          { id: 'e', shape: 'ellipse', x: 0, y: 0, width: 80, height: 40, text: '' },
          { id: 'd', shape: 'diamond', x: 0, y: 0, width: 80, height: 40, text: '' },
          { id: 't', shape: 'text', x: 0, y: 0, width: 80, height: 40, text: 'Heading' },
          { id: 'n', shape: 'note', x: 0, y: 0, width: 160, height: 120, text: 'Ask the team', includeInPlan: true, linkPageId: 'detail' },
          { id: 'a', shape: 'arrow', points: [{ x: 0, y: 0 }, { x: 40, y: 10 }], text: '' },
          { id: 'p', shape: 'draw', points: Array.from({ length: 256 }, (_, i) => ({ x: i, y: i })), text: '', layer: 3 },
        ],
      },
    )
    doc.groups.push({ id: 'linked', name: 'Linked', linkPageId: 'notes' })
    doc.nodes[0] = { ...doc.nodes[0]!, groupId: 'linked' }
    expect(await validateDocumentSchema(doc)).toMatchObject({ valid: true })
    expect(checkIntegrity(doc)).toEqual([])
  })

  it('rejects duplicate pages and broken links', () => {
    expect(issuesAfter((doc) => {
      doc.pages.push({ ...planning, id: 'overview' })
      doc.groups.push({ id: 'g', name: 'G', linkPageId: 'gone' })
    })).toEqual([
      `/groups/${design().groups.length}/linkPageId: Page "gone" does not exist.`,
      '/pages/1/id: Duplicate page id "overview".',
    ])
  })

  it('checks each annotation against its shape', () => {
    const issues = issuesAfter((doc) => {
      doc.pages[0]!.annotations = [
        { id: 'a', shape: 'rectangle', text: '' },
        { id: 'a', shape: 'arrow', x: 0, points: [{ x: 0, y: 0 }, { x: 1, y: 1 }], text: '' },
        { id: 'b', shape: 'text', x: 0, y: 0, width: 10, height: 10, text: '', includeInPlan: true },
        { id: 'c', shape: 'note', x: 0, y: 0, width: 10, height: 10, text: '', linkPageId: 'overview' },
        { id: 'd', shape: 'arrow', text: '' },
      ]
    })
    expect(issues).toEqual([
      '/pages/0/annotations/1/id: Duplicate annotation id "a".',
      '/pages/0/annotations/0: A rectangle needs x, y, width and height.',
      '/pages/0/annotations/1: An arrow has points instead of a box.',
      '/pages/0/annotations/2/includeInPlan: Only a note, rectangle, ellipse or diamond can be included in the plan.',
      '/pages/0/annotations/3/linkPageId: A note cannot link to its own page.',
      '/pages/0/annotations/4: An arrow needs at least two points.',
    ])
  })

  it('lets one page hold a component, a cloud service, a stage and shapes, with sizes and layers', async () => {
    const doc = readDocument('fixtures/readiness/delivery.cascade.json')
    const { services, pipeline } = doc.design.delivery
    doc.pages.push({
      ...planning,
      layout: {
        ...planning.layout,
        nodes: [{ nodeId: doc.nodes[0]!.id, x: 0, y: 0, width: 320, height: 120, layer: -2 }],
        services: [{ serviceId: services[0]!.id, x: 400, y: 0, height: 96 }],
        stages: [{ stageId: pipeline.stages[0]!.id, x: 800, y: 0, layer: 5 }],
      },
      annotations: [{ id: 'box', shape: 'diamond', x: 0, y: 300, width: 80, height: 40, text: 'Later', includeInPlan: false }],
    })
    expect(await validateDocumentSchema(doc)).toMatchObject({ valid: true })
    expect(checkIntegrity(doc)).toEqual([])
  })

  it('checks the points of pen strokes and arrows', () => {
    const line = (count: number) => Array.from({ length: count }, (_, i) => ({ x: i, y: i }))
    expect(issuesAfter((doc) => {
      doc.pages[0]!.annotations = [
        { id: 'a', shape: 'draw', text: '', points: line(1) },
        { id: 'b', shape: 'draw', text: '', points: line(2), start: { kind: 'shape', id: 'a' } },
        { id: 'c', shape: 'arrow', text: '', points: line(33) },
        { id: 'd', shape: 'arrow', text: '', points: line(2), end: { kind: 'shape', id: 'a' } },
      ]
    })).toEqual([
      '/pages/0/annotations/0: A pen stroke needs at least two points.',
      '/pages/0/annotations/1/start: Only an arrow can be attached.',
      '/pages/0/annotations/2/points: An arrow has at most 32 points.',
      '/pages/0/annotations/3/end: Shape "a" is not a box shape on this page.',
    ])
  })

  it('accepts an arrow attached to a component and a shape on its page', async () => {
    const doc = design()
    const nodeId = doc.pages[0]!.layout.nodes[0]!.nodeId
    doc.pages[0]!.annotations = [
      { id: 'box', shape: 'rectangle', x: 400, y: 0, width: 80, height: 40, text: '' },
      { id: 'a', shape: 'arrow', points: [{ x: 0, y: 0 }, { x: 400, y: 20 }], start: { kind: 'component', id: nodeId }, end: { kind: 'shape', id: 'box' }, text: '' },
    ]
    expect(await validateDocumentSchema(doc)).toMatchObject({ valid: true })
    expect(checkIntegrity(doc)).toEqual([])
  })

  it('rejects attachments that are not arrows, are off the page or join a shape to itself', () => {
    const issues = issuesAfter((doc) => {
      doc.pages[0]!.annotations = [
        { id: 'box', shape: 'rectangle', x: 0, y: 0, width: 80, height: 40, start: { kind: 'shape', id: 'box' }, text: '' },
        { id: 'a', shape: 'arrow', points: [{ x: 0, y: 0 }, { x: 1, y: 1 }], start: { kind: 'component', id: 'gone' }, end: { kind: 'shape', id: 'b' }, text: '' },
        { id: 'b', shape: 'arrow', points: [{ x: 0, y: 0 }, { x: 1, y: 1 }], start: { kind: 'shape', id: 'box' }, end: { kind: 'shape', id: 'box' }, text: '' },
      ]
    })
    expect(issues).toEqual([
      '/pages/0/annotations/0/start: Only an arrow can be attached.',
      '/pages/0/annotations/1/start: Component "gone" is not on this page.',
      '/pages/0/annotations/1/end: Shape "b" is not a box shape on this page.',
      '/pages/0/annotations/2/end: An arrow cannot start and end on the same shape.',
    ])
  })

  it('rejects a component placed twice on one page or a page past the limit', async () => {
    expect(issuesAfter((doc) => {
      const layout = doc.pages[0]!.layout
      layout.nodes.push({ ...layout.nodes[0]! })
    })).toEqual([`/pages/0/layout/nodes/${design().pages[0]!.layout.nodes.length}/nodeId: Node "${design().pages[0]!.layout.nodes[0]!.nodeId}" is positioned twice.`])
    const doc = design()
    doc.pages = Array.from({ length: 21 }, (_, i) => ({ ...planning, id: `p${i}` }))
    expect(await validateDocumentSchema(doc)).toMatchObject({ valid: false })
  })

  it('rejects arrowheads on anything but an arrow', () => {
    const issues = issuesAfter((doc) => {
      doc.pages[0]!.annotations.push({ id: 'box-heads', shape: 'rectangle', x: 0, y: 0, width: 100, height: 60, text: '', style: { arrowheads: 'both' } })
    })
    expect(issues.some(i => i.endsWith('Only an arrow has arrowheads.'))).toBe(true)
  })
})

describe('pipeline integrity', () => {
  const pipeline = (): CascadeDocument => readDocument('fixtures/delivery/pipeline-aws.cascade.json')
  const after = (edit: (doc: CascadeDocument) => void): string[] => {
    const doc = pipeline()
    edit(doc)
    return checkIntegrity(doc).map(issue => `${issue.path}: ${issue.message}`)
  }

  it.each(['delivery/pipeline-aws', 'delivery/pipeline-azure', 'delivery/pipeline-gcp', 'readiness/pipeline-only'])('accepts %s', async (name) => {
    const doc = readDocument(`fixtures/${name}.cascade.json`)
    expect(await validateDocumentSchema(doc)).toMatchObject({ valid: true })
    expect(checkIntegrity(doc)).toEqual([])
  })

  it('reports triggers, conditions, components and pages that do not fit together', () => {
    const messages = after((doc) => {
      const { pipeline } = doc.design.delivery
      pipeline.customPlatform = 'Ours'
      pipeline.triggers = [{ kind: 'manual', branches: ['main'] }, { kind: 'schedule' }, { kind: 'manual' }]
      pipeline.stages[0]!.runsOn = ['tag-created']
      pipeline.stages[1]!.groupId = 'g-missing'
      pipeline.stages[1]!.steps[0]!.nodeId = 'n-missing'
      delete pipeline.stages[3]!.steps[1]!.name
      const page = doc.pages.find(p => p.layout.stages !== undefined)!
      page.layout.stages!.push({ stageId: 'st-gone', x: 0, y: 0 }, { stageId: 'st-dev', x: 0, y: 0 })
      page.annotations[1]!.end = { kind: 'stage', id: 'st-other' }
    })
    for (const path of ['/pipeline/customPlatform', '/triggers/0', '/triggers/1', '/triggers/2', '/stages/0/runsOn', '/stages/1/groupId', '/stages/1/steps/0/nodeId', '/stages/3/steps/1', '/layout/stages/7', '/layout/stages/8', '/annotations/1/end'])
      expect(messages.filter(m => m.includes(path)), path).not.toEqual([])
  })

  it('refuses branch, tag and schedule text that is not a pattern', async () => {
    for (const trigger of [{ kind: 'branch-updated', branches: ['${{ secrets.X }}'] }, { kind: 'tag-created', tags: ['v1\n'] }, { kind: 'schedule', schedule: '* * * *' }]) {
      const doc = pipeline()
      doc.design.delivery.pipeline.triggers = [trigger as never]
      expect((await validateDocumentSchema(doc)).valid, JSON.stringify(trigger)).toBe(false)
    }
  })

  // A pipeline has to stay readable for a platform that is added later.
  it('stores no platform terms outside the platform itself', () => {
    const defs = JSON.parse(readFileSync(new URL('../schema/cascade.schema.json', import.meta.url), 'utf8')).$defs as Record<string, unknown>
    const text = Object.entries(defs).filter(([name]) => /^(Pipeline|GitRef)/.test(name) && name !== 'PipelinePlatform').map(([, def]) => JSON.stringify(def)).join('').replaceAll('"github-actions"', '')
    expect(text).not.toMatch(/github|workflow|pull.request|dispatch/i)
  })
})
