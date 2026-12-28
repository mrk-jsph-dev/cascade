// Referential integrity of a schema-valid document: ids are unique in their scope and every
// reference resolves to an entity of the right kind. Semantic rules (which connections are
// allowed, practice rules) belong to the engine's validator and are not checked here.
import { MAX_REPORTED_ISSUES } from './limits'
import type { CascadeDocument, Decision, Delivery, DesignScope, Edge, HostingScaling, Node, Operation, OperationStep, PipelineStep, PipelineTrigger } from './generated/types'

export interface IntegrityIssue {
  /** JSON Pointer to the offending value. */
  path: string
  message: string
}

class IssueList {
  readonly items: IntegrityIssue[] = []
  get full(): boolean {
    return this.items.length >= MAX_REPORTED_ISSUES
  }

  add(path: string, message: string): void {
    if (!this.full) this.items.push({ path, message })
  }
}

function checkUnique(issues: IssueList, items: ReadonlyArray<{ id: string }>, basePath: string, what: string): Set<string> {
  const seen = new Set<string>()
  items.forEach((item, index) => {
    if (seen.has(item.id)) issues.add(`${basePath}/${index}/id`, `Duplicate ${what} id "${item.id}".`)
    seen.add(item.id)
  })
  return seen
}

function operationsOf(node: Node): Operation[] {
  return node.kind === 'service' || node.kind === 'worker' ? node.spec.operations : []
}

function stepEdgeKind(step: OperationStep): Edge['kind'] {
  switch (step.type) {
    case 'call': return 'http'
    case 'publish': return 'publish'
    case 'query': return 'persistence'
    case 'cacheGet':
    case 'cacheSet': return 'cache'
  }
}

/**
 * Operations a request from `sourceId` can reach over http edges. Gateways forward to every
 * http target (their routes are derived from those edges), so the search passes through them and
 * stops at the first service or worker on each path.
 */
export function reachableOperations(sourceId: string, edges: readonly Edge[], nodes: ReadonlyMap<string, Node>): { nodeId: string, operationId: string }[] {
  const result: { nodeId: string, operationId: string }[] = []
  const visited = new Set<string>([sourceId])
  const queue = [sourceId]
  while (queue.length > 0) {
    const from = queue.shift()!
    for (const edge of edges) {
      if (edge.kind !== 'http' || edge.source.nodeId !== from || visited.has(edge.target.nodeId)) continue
      visited.add(edge.target.nodeId)
      const target = nodes.get(edge.target.nodeId)
      if (target?.kind === 'gateway') queue.push(target.id)
      else if (target) for (const operation of operationsOf(target)) result.push({ nodeId: target.id, operationId: operation.id })
    }
  }
  return result
}

/** Reachable operation IDs used by integrity checks and existing document commands. */
export function reachableOperationIds(sourceId: string, edges: readonly Edge[], nodes: ReadonlyMap<string, Node>): Set<string> {
  return new Set(reachableOperations(sourceId, edges, nodes).map(operation => operation.operationId))
}

/** Decision statuses that carry a value (a style, organization or technology choice). */
export function decisionHasValue(decision: Decision): boolean {
  return decision.status === 'confirmed' || decision.status === 'proposed'
}

/**
 * Provenance rules shared by every decision: only the user or an accepted recommendation can
 * confirm, an unconfirmed value says where it came from, and an open decision names no source.
 * When `hasValue` is given, the value must be present exactly when the status carries one.
 */
function checkDecision(issues: IssueList, decision: Decision, path: string, hasValue?: boolean): void {
  const { status, source } = decision
  if (status === 'confirmed' && source !== 'user' && source !== 'recommendation') {
    issues.add(`${path}/source`, 'A confirmed decision must come from the user or an accepted recommendation.')
  }
  else if (status === 'proposed' && (source === undefined || source === 'user')) {
    issues.add(`${path}/source`, 'A proposed decision must say whether it was inherited, defaulted or recommended.')
  }
  else if ((status === 'unresolved' || status === 'delegated') && source !== undefined) {
    issues.add(`${path}/source`, `A ${status} decision has no source.`)
  }
  if (hasValue !== undefined && hasValue !== decisionHasValue(decision)) {
    issues.add(`${path}/status`, hasValue ? `A ${status} decision cannot have a value.` : `A ${status} decision needs a value.`)
  }
}

function checkDesign(issues: IssueList, doc: CascadeDocument, nodes: ReadonlyMap<string, Node>, edges: ReadonlyMap<string, Edge>): void {
  const design = doc.design
  checkDecision(issues, design.system.styleDecision, '/design/system/styleDecision', doc.style !== null)

  const described = new Set<string>()
  design.components.forEach((component, c) => {
    const path = `/design/components/${c}/nodeId`
    if (!nodes.has(component.nodeId)) issues.add(path, `Node "${component.nodeId}" does not exist.`)
    else if (described.has(component.nodeId)) issues.add(path, `Node "${component.nodeId}" is described twice.`)
    described.add(component.nodeId)
  })

  // Design items share one id namespace so that decisions can refer to any of them.
  const designIds = new Set<string>()
  const claim = (id: string, path: string): void => {
    if (designIds.has(id)) issues.add(path, `Duplicate design item id "${id}".`)
    designIds.add(id)
  }
  design.applications.forEach((app, a) => claim(app.id, `/design/applications/${a}/id`))
  for (const key of ['technologies', 'patterns', 'qualityRequirements', 'decisions', 'constraints', 'assumptions'] as const) {
    design[key].forEach((item, i) => claim(item.id, `/design/${key}/${i}/id`))
  }
  const applicationIds = new Set(design.applications.map(app => app.id))

  const assigned = new Set<string>()
  design.applications.forEach((app, a) => {
    const path = `/design/applications/${a}`
    app.nodeIds.forEach((nodeId, n) => {
      if (!nodes.has(nodeId)) issues.add(`${path}/nodeIds/${n}`, `Node "${nodeId}" does not exist.`)
      else if (assigned.has(nodeId)) issues.add(`${path}/nodeIds/${n}`, `Node "${nodeId}" belongs to more than one application.`)
      assigned.add(nodeId)
    })
    checkDecision(issues, app.organizationDecision, `${path}/organizationDecision`, app.organization !== undefined)
    const moduleIds = checkUnique(issues, app.modules, `${path}/modules`, 'module')
    checkUnique(issues, app.dependencyRules, `${path}/dependencyRules`, 'dependency rule')
    app.dependencyRules.forEach((rule, r) => {
      const rulePath = `${path}/dependencyRules/${r}`
      for (const key of ['fromModuleId', 'toModuleId'] as const) {
        if (!moduleIds.has(rule[key])) issues.add(`${rulePath}/${key}`, `Module "${rule[key]}" does not exist in this application.`)
      }
      if (rule.fromModuleId === rule.toModuleId) issues.add(rulePath, 'A dependency rule needs two different modules.')
    })
  })

  const checkScope = (scope: DesignScope, path: string): void => {
    const { level, targetId } = scope
    if (level === 'system') {
      if (targetId !== undefined) issues.add(`${path}/targetId`, 'A system scope has no target.')
      return
    }
    const exists = level === 'application' ? applicationIds.has.bind(applicationIds) : level === 'component' ? nodes.has.bind(nodes) : edges.has.bind(edges)
    if (targetId === undefined) issues.add(path, `A ${level} scope must name its target.`)
    else if (!exists(targetId)) issues.add(`${path}/targetId`, `The ${level} "${targetId}" does not exist.`)
  }

  design.technologies.forEach((technology, i) => {
    const path = `/design/technologies/${i}`
    checkScope(technology.scope, `${path}/scope`)
    checkDecision(issues, technology.decision, `${path}/decision`, technology.choice !== undefined)
  })
  design.patterns.forEach((pattern, i) => {
    const path = `/design/patterns/${i}`
    checkScope(pattern.scope, `${path}/scope`)
    checkDecision(issues, pattern.decision, `${path}/decision`)
  })
  design.qualityRequirements.forEach((requirement, i) => {
    const path = `/design/qualityRequirements/${i}`
    checkScope(requirement.scope, `${path}/scope`)
    checkDecision(issues, requirement.decision, `${path}/decision`)
    // Targets are never filled in by Cascade, so one can only exist as the user's confirmed input.
    if (requirement.target !== undefined && (requirement.decision.status !== 'confirmed' || requirement.decision.source !== 'user')) {
      issues.add(`${path}/target`, 'A quality target must be confirmed by the user.')
    }
  })
  design.decisions.forEach((decision, i) => {
    decision.relatedIds.forEach((id, r) => {
      if (!nodes.has(id) && !edges.has(id) && !designIds.has(id)) {
        issues.add(`/design/decisions/${i}/relatedIds/${r}`, `"${id}" is not a component, connection or design item.`)
      }
    })
  })
  checkDelivery(issues, design.delivery, nodes, new Set(doc.groups.map(g => g.id)))
}

function checkScaling(issues: IssueList, scaling: HostingScaling | undefined, path: string): void {
  if (scaling && scaling.minReplicas > scaling.maxReplicas) issues.add(path, 'The minimum replica count is above the maximum.')
}

function checkDelivery(issues: IssueList, delivery: Delivery, nodes: ReadonlyMap<string, Node>, groupIds: ReadonlySet<string>): void {
  const base = '/design/delivery'
  checkDecision(issues, delivery.targetDecision, `${base}/targetDecision`, delivery.target !== undefined)
  const environmentIds = checkUnique(issues, delivery.environments, `${base}/environments`, 'environment')

  const serviceIds = checkUnique(issues, delivery.services, `${base}/services`, 'cloud service')
  const hosted = new Set<string>()
  delivery.services.forEach((service, s) => {
    const path = `${base}/services/${s}`
    service.nodeIds.forEach((nodeId, n) => {
      if (!nodes.has(nodeId)) issues.add(`${path}/nodeIds/${n}`, `Node "${nodeId}" does not exist.`)
      else if (hosted.has(nodeId)) issues.add(`${path}/nodeIds/${n}`, `Node "${nodeId}" runs on more than one service.`)
      hosted.add(nodeId)
    })
    checkDecision(issues, service.decision, `${path}/decision`, service.mappingId !== undefined || service.customService !== undefined)
    if (service.mappingId !== undefined && service.customService !== undefined) {
      issues.add(`${path}/customService`, 'A service is either from the catalog or your own, not both.')
    }
    checkScaling(issues, service.scaling, `${path}/scaling`)
    if (service.groupId !== undefined && !groupIds.has(service.groupId)) issues.add(`${path}/groupId`, `Group "${service.groupId}" does not exist.`)
    const seen = new Set<string>()
    service.environments.forEach((item, e) => {
      const at = `${path}/environments/${e}`
      if (!environmentIds.has(item.environmentId)) issues.add(`${at}/environmentId`, `Environment "${item.environmentId}" does not exist.`)
      else if (seen.has(item.environmentId)) issues.add(`${at}/environmentId`, `Environment "${item.environmentId}" is listed twice.`)
      seen.add(item.environmentId)
      checkScaling(issues, item.scaling, `${at}/scaling`)
    })
  })
  checkUnique(issues, delivery.connections, `${base}/connections`, 'cloud connection')
  delivery.connections.forEach((connection, c) => {
    const path = `${base}/connections/${c}`
    for (const side of ['from', 'to'] as const) {
      if (!serviceIds.has(connection[side])) issues.add(`${path}/${side}`, `Cloud service "${connection[side]}" does not exist.`)
    }
    if (connection.from === connection.to) issues.add(`${path}/to`, 'A service cannot connect to itself.')
  })

  const pipeline = delivery.pipeline
  checkDecision(issues, pipeline.platformDecision, `${base}/pipeline/platformDecision`, pipeline.platform !== undefined || pipeline.customPlatform !== undefined)
  if (pipeline.platform !== undefined && pipeline.customPlatform !== undefined) {
    issues.add(`${base}/pipeline/customPlatform`, 'A platform is either a supported one or your own, not both.')
  }
  const triggers = checkTriggers(issues, pipeline.triggers ?? [], `${base}/pipeline/triggers`)
  const stageIds = checkUnique(issues, pipeline.stages, `${base}/pipeline/stages`, 'pipeline stage')
  pipeline.stages.forEach((stage, s) => {
    const path = `${base}/pipeline/stages/${s}`
    stage.dependsOn.forEach((id, d) => {
      if (id === stage.id) issues.add(`${path}/dependsOn/${d}`, 'A stage cannot wait for itself.')
      else if (!stageIds.has(id)) issues.add(`${path}/dependsOn/${d}`, `Stage "${id}" does not exist.`)
    })
    if (new Set(stage.dependsOn).size !== stage.dependsOn.length) issues.add(`${path}/dependsOn`, 'A stage lists the same dependency twice.')
    if (stage.environmentId !== undefined && !environmentIds.has(stage.environmentId)) {
      issues.add(`${path}/environmentId`, `Environment "${stage.environmentId}" does not exist.`)
    }
    stage.runsOn?.forEach((kind, r) => {
      if (!triggers.has(kind)) issues.add(`${path}/runsOn/${r}`, 'A stage can run only on a trigger the pipeline has.')
      else if (stage.runsOn!.indexOf(kind) !== r) issues.add(`${path}/runsOn/${r}`, 'A stage lists the same trigger twice.')
    })
    if (stage.groupId !== undefined && !groupIds.has(stage.groupId)) issues.add(`${path}/groupId`, `Group "${stage.groupId}" does not exist.`)
    checkUnique(issues, stage.steps, `${path}/steps`, 'pipeline step')
    stage.steps.forEach((step, t) => {
      if ((step.action === 'run') !== (step.command !== undefined)) {
        issues.add(`${path}/steps/${t}/command`, step.action === 'run' ? 'A custom step needs a command.' : 'Only a custom step has a command.')
      }
      if (TOOL_ACTIONS.has(step.action) !== (step.tool !== undefined)) {
        issues.add(`${path}/steps/${t}/tool`, TOOL_ACTIONS.has(step.action) ? 'This step needs a build tool.' : 'Only the setup, build, test and audit steps have a build tool.')
      }
      if (step.action === 'other' && step.name === undefined) issues.add(`${path}/steps/${t}/name`, 'A step in your own words needs a name.')
      if (step.nodeId !== undefined && !nodes.has(step.nodeId)) issues.add(`${path}/steps/${t}/nodeId`, `Node "${step.nodeId}" does not exist.`)
    })
  })
}

/** At most one trigger of each kind, each with only the fields its kind has. Returns the kinds. */
function checkTriggers(issues: IssueList, triggers: readonly PipelineTrigger[], base: string): ReadonlySet<PipelineTrigger['kind']> {
  const kinds = new Set<PipelineTrigger['kind']>()
  triggers.forEach(({ kind, branches, tags, schedule }, t) => {
    const path = `${base}/${t}`
    if (kinds.has(kind)) issues.add(`${path}/kind`, 'A pipeline has at most one trigger of each kind.')
    kinds.add(kind)
    if (branches !== undefined && kind !== 'change-proposed' && kind !== 'branch-updated') issues.add(`${path}/branches`, 'Only triggers for proposed changes and branch updates have branches.')
    if (tags !== undefined && kind !== 'tag-created') issues.add(`${path}/tags`, 'Only a tag trigger has tags.')
    if ((schedule !== undefined) !== (kind === 'schedule')) issues.add(`${path}/schedule`, kind === 'schedule' ? 'A schedule trigger needs a schedule.' : 'Only a schedule trigger has a schedule.')
  })
  return kinds
}

/** Step actions that every language but .NET shares; the step's tool says which commands they run. */
const TOOL_ACTIONS: ReadonlySet<PipelineStep['action']> = new Set(['setup-runtime', 'build', 'test', 'audit'])

const ARROW_TARGET_NAME = { component: 'Component', service: 'Cloud service', stage: 'Stage' } as const

const BOX_SHAPES = new Set(['rectangle', 'ellipse', 'diamond', 'text', 'note'])

/**
 * Pages: unique ids; each places a component or frames a group at most once, and only ones that
 * exist; a planning page places nothing. Annotations have unique ids on their page and the
 * geometry their shape needs (a box, or points for an arrow); only notes are exported or link to
 * another page.
 */
function checkPages(issues: IssueList, doc: CascadeDocument, nodes: ReadonlyMap<string, Node>, groupIds: ReadonlySet<string>): void {
  if (doc.pages.length === 0) issues.add('/pages', 'A document needs at least one page.')
  const pageIds = checkUnique(issues, doc.pages, '/pages', 'page')
  const serviceIds = new Set(doc.design.delivery.services.map(s => s.id))
  const stageIds = new Set(doc.design.delivery.pipeline.stages.map(s => s.id))
  doc.pages.forEach((page, p) => {
    const base = `/pages/${p}`
    if (page.kind === 'planning' && (page.layout.nodes.length > 0 || page.layout.groups.length > 0)) {
      issues.add(`${base}/layout`, 'A planning page holds only shapes and notes, not components.')
    }
    if (page.kind === 'cloud' && page.layout.nodes.length > 0) issues.add(`${base}/layout/nodes`, 'A cloud page holds cloud services, not components.')
    if ((page.kind === 'cloud') !== (page.layout.services !== undefined)) {
      issues.add(`${base}/layout/services`, page.kind === 'cloud' ? 'A cloud page needs a list of services.' : 'Only a cloud page places cloud services.')
    }
    const placedServices = new Set<string>()
    page.layout.services?.forEach((position, i) => {
      const path = `${base}/layout/services/${i}/serviceId`
      if (!serviceIds.has(position.serviceId)) issues.add(path, `Cloud service "${position.serviceId}" does not exist.`)
      else if (placedServices.has(position.serviceId)) issues.add(path, `Cloud service "${position.serviceId}" is positioned twice.`)
      placedServices.add(position.serviceId)
    })
    if (page.kind === 'pipeline' && page.layout.nodes.length > 0) issues.add(`${base}/layout/nodes`, 'A pipeline page holds stages, not components.')
    if ((page.kind === 'pipeline') !== (page.layout.stages !== undefined)) {
      issues.add(`${base}/layout/stages`, page.kind === 'pipeline' ? 'A pipeline page needs a list of stages.' : 'Only a pipeline page places stages.')
    }
    const placedStages = new Set<string>()
    page.layout.stages?.forEach((position, i) => {
      const path = `${base}/layout/stages/${i}/stageId`
      if (!stageIds.has(position.stageId)) issues.add(path, `Stage "${position.stageId}" does not exist.`)
      else if (placedStages.has(position.stageId)) issues.add(path, `Stage "${position.stageId}" is positioned twice.`)
      placedStages.add(position.stageId)
    })
    const placed = new Set<string>()
    page.layout.nodes.forEach((position, i) => {
      const path = `${base}/layout/nodes/${i}/nodeId`
      if (!nodes.has(position.nodeId)) issues.add(path, `Node "${position.nodeId}" does not exist.`)
      else if (placed.has(position.nodeId)) issues.add(path, `Node "${position.nodeId}" is positioned twice.`)
      placed.add(position.nodeId)
    })
    const boxed = new Set<string>()
    page.layout.groups.forEach((bounds, i) => {
      const path = `${base}/layout/groups/${i}/groupId`
      if (!groupIds.has(bounds.groupId)) issues.add(path, `Group "${bounds.groupId}" does not exist.`)
      else if (boxed.has(bounds.groupId)) issues.add(path, `Group "${bounds.groupId}" has two bounds.`)
      boxed.add(bounds.groupId)
    })
    checkUnique(issues, page.annotations, `${base}/annotations`, 'annotation')
    page.annotations.forEach((annotation, a) => {
      const path = `${base}/annotations/${a}`
      const box = annotation.x !== undefined && annotation.y !== undefined && annotation.width !== undefined && annotation.height !== undefined
      const partialBox = annotation.x !== undefined || annotation.y !== undefined || annotation.width !== undefined || annotation.height !== undefined
      if (BOX_SHAPES.has(annotation.shape)) {
        if (!box) issues.add(path, `A ${annotation.shape} needs x, y, width and height.`)
        if (annotation.points !== undefined) issues.add(`${path}/points`, `Only an arrow has points.`)
      }
      else {
        if (annotation.points === undefined || annotation.points.length < 2) issues.add(path, 'An arrow needs at least two points.')
        if (partialBox) issues.add(path, 'An arrow has points instead of a box.')
      }
      if (annotation.shape !== 'arrow' && annotation.style?.arrowheads !== undefined) issues.add(`${path}/style/arrowheads`, 'Only an arrow has arrowheads.')
      if (annotation.shape !== 'arrow') {
        if (annotation.start !== undefined) issues.add(`${path}/start`, 'Only an arrow can be attached.')
        if (annotation.end !== undefined) issues.add(`${path}/end`, 'Only an arrow can be attached.')
      }
      else {
        for (const side of ['start', 'end'] as const) {
          const end = annotation[side]
          if (end === undefined) continue
          const onPage = end.kind === 'component'
            ? placed.has(end.id)
            : end.kind === 'service'
              ? placedServices.has(end.id)
              : end.kind === 'stage'
                ? placedStages.has(end.id)
                : page.annotations.some(other => other.id === end.id && other.shape !== 'arrow')
          if (!onPage) issues.add(`${path}/${side}`, end.kind === 'shape' ? `Shape "${end.id}" is not a box shape on this page.` : `${ARROW_TARGET_NAME[end.kind]} "${end.id}" is not on this page.`)
        }
        if (annotation.start && annotation.end && annotation.start.kind === annotation.end.kind && annotation.start.id === annotation.end.id) {
          issues.add(`${path}/end`, 'An arrow cannot start and end on the same shape.')
        }
      }
      if (annotation.shape !== 'note') {
        if (annotation.includeInPlan !== undefined) issues.add(`${path}/includeInPlan`, 'Only a note can be included in the plan.')
        if (annotation.linkPageId !== undefined) issues.add(`${path}/linkPageId`, 'Only a note can link to a page.')
      }
      else if (annotation.linkPageId !== undefined && (!pageIds.has(annotation.linkPageId) || annotation.linkPageId === page.id)) {
        issues.add(`${path}/linkPageId`, annotation.linkPageId === page.id ? 'A note cannot link to its own page.' : `Page "${annotation.linkPageId}" does not exist.`)
      }
    })
  })
}

/** Returns up to MAX_REPORTED_ISSUES problems; an empty list means every reference resolves. */
export function checkIntegrity(doc: CascadeDocument): IntegrityIssue[] {
  const issues = new IssueList()

  const nodes = new Map<string, Node>()
  doc.nodes.forEach((node, index) => {
    if (nodes.has(node.id)) issues.add(`/nodes/${index}/id`, `Duplicate node id "${node.id}".`)
    nodes.set(node.id, node)
  })
  const edges = new Map<string, Edge>()
  doc.edges.forEach((edge, index) => {
    if (edges.has(edge.id)) issues.add(`/edges/${index}/id`, `Duplicate edge id "${edge.id}".`)
    edges.set(edge.id, edge)
  })
  const groupIds = checkUnique(issues, doc.groups, '/groups', 'group')
  const contractIds = checkUnique(issues, doc.contracts, '/contracts', 'contract')
  const scenarioIds = checkUnique(issues, doc.simulation.scenarios, '/simulation/scenarios', 'scenario')

  const slugs = new Set<string>()
  doc.nodes.forEach((node, n) => {
    const path = `/nodes/${n}`
    if (slugs.has(node.slug)) issues.add(`${path}/slug`, `Duplicate node slug "${node.slug}".`)
    slugs.add(node.slug)
    if (node.groupId !== undefined && !groupIds.has(node.groupId)) {
      issues.add(`${path}/groupId`, `Group "${node.groupId}" does not exist.`)
    }
    if (node.kind === 'broker') checkUnique(issues, node.spec.channels, `${path}/spec/channels`, 'channel')
    if (node.kind === 'service' || node.kind === 'worker') {
      checkUnique(issues, node.spec.operations, `${path}/spec/operations`, 'operation')
    }
  })

  const channelExists = (nodeId: string, channelId: string): boolean => {
    const node = nodes.get(nodeId)
    return node?.kind === 'broker' && node.spec.channels.some(channel => channel.id === channelId)
  }

  doc.edges.forEach((edge, e) => {
    const path = `/edges/${e}`
    for (const end of ['source', 'target'] as const) {
      const endpoint = edge[end]
      if (!nodes.has(endpoint.nodeId)) {
        issues.add(`${path}/${end}/nodeId`, `Node "${endpoint.nodeId}" does not exist.`)
      }
      else if ('channelId' in endpoint && !channelExists(endpoint.nodeId, endpoint.channelId)) {
        issues.add(`${path}/${end}/channelId`, `Channel "${endpoint.channelId}" does not exist on node "${endpoint.nodeId}".`)
      }
    }
  })

  doc.nodes.forEach((node, n) => {
    if (node.kind === 'trafficSource' && node.spec.operationId !== undefined) {
      const operationId = node.spec.operationId
      if (!reachableOperationIds(node.id, doc.edges, nodes).has(operationId)) {
        issues.add(`/nodes/${n}/spec/operationId`, `Operation "${operationId}" is not on a node this traffic source connects to.`)
      }
    }
    operationsOf(node).forEach((operation, o) => {
      const path = `/nodes/${n}/spec/operations/${o}`
      const trigger = operation.trigger
      if (trigger.type === 'http') {
        for (const key of ['requestContractId', 'responseContractId'] as const) {
          const id = trigger[key]
          if (id !== undefined && !contractIds.has(id)) issues.add(`${path}/trigger/${key}`, `Contract "${id}" does not exist.`)
        }
      }
      else {
        const edge = edges.get(trigger.edgeId)
        if (edge?.kind !== 'consume' || edge.target.nodeId !== node.id) {
          issues.add(`${path}/trigger/edgeId`, `Edge "${trigger.edgeId}" is not a consume edge into this node.`)
        }
        if (!contractIds.has(trigger.contractId)) issues.add(`${path}/trigger/contractId`, `Contract "${trigger.contractId}" does not exist.`)
      }
      operation.steps.forEach((step, s) => {
        const stepPath = `${path}/steps/${s}`
        const edge = edges.get(step.edgeId)
        const kind = stepEdgeKind(step)
        if (edge?.kind !== kind || edge.source.nodeId !== node.id) {
          issues.add(`${stepPath}/edgeId`, `Edge "${step.edgeId}" is not a ${kind} edge from this node.`)
          return
        }
        if (step.type === 'call') {
          const target = nodes.get(edge.target.nodeId)
          const hasOperations = target?.kind === 'service' || target?.kind === 'worker'
          if (step.operationId === undefined) {
            if (hasOperations) issues.add(stepPath, 'A call to a service must name the called operation.')
          }
          else if (!target || !operationsOf(target).some(op => op.id === step.operationId)) {
            issues.add(`${stepPath}/operationId`, `Operation "${step.operationId}" does not exist on the called node.`)
          }
        }
        if (step.type === 'publish' && !contractIds.has(step.contractId)) {
          issues.add(`${stepPath}/contractId`, `Contract "${step.contractId}" does not exist.`)
        }
      })
    })
  })

  doc.contracts.forEach((contract, c) => {
    contract.fields.forEach((field, f) => {
      const path = `/contracts/${c}/fields/${f}`
      if (field.type === 'ref') {
        if (field.refContractId === undefined) issues.add(`${path}/refContractId`, 'A ref field must name a contract.')
        else if (!contractIds.has(field.refContractId)) issues.add(`${path}/refContractId`, `Contract "${field.refContractId}" does not exist.`)
      }
      else if (field.refContractId !== undefined) {
        issues.add(`${path}/refContractId`, `Only ref fields name a contract; this field has type ${field.type}.`)
      }
    })
  })

  doc.groups.forEach((group, g) => {
    if (group.style?.arrowheads !== undefined) issues.add(`/groups/${g}/style/arrowheads`, 'Only an arrow has arrowheads.')
    if (group.linkPageId !== undefined && !doc.pages.some(page => page.id === group.linkPageId)) {
      issues.add(`/groups/${g}/linkPageId`, `Page "${group.linkPageId}" does not exist.`)
    }
  })
  checkPages(issues, doc, nodes, groupIds)

  const active = doc.simulation.activeScenarioId
  if (active !== undefined && !scenarioIds.has(active)) {
    issues.add('/simulation/activeScenarioId', `Scenario "${active}" does not exist.`)
  }
  doc.simulation.scenarios.forEach((scenario, s) => {
    const path = `/simulation/scenarios/${s}`
    checkUnique(issues, scenario.traffic, `${path}/traffic`, 'traffic profile')
    checkUnique(issues, scenario.faults, `${path}/faults`, 'fault')
    scenario.traffic.forEach((traffic, t) => {
      if (nodes.get(traffic.sourceNodeId)?.kind !== 'trafficSource') {
        issues.add(`${path}/traffic/${t}/sourceNodeId`, `Node "${traffic.sourceNodeId}" is not a traffic source.`)
      }
    })
    scenario.faults.forEach((fault, f) => {
      const faultPath = `${path}/faults/${f}`
      const nodeRef = 'nodeId' in fault ? fault.nodeId : 'target' in fault ? fault.target.nodeId : undefined
      const edgeRef = 'edgeId' in fault ? fault.edgeId : 'target' in fault ? fault.target.edgeId : undefined
      if (nodeRef !== undefined && !nodes.has(nodeRef)) issues.add(faultPath, `Node "${nodeRef}" does not exist.`)
      if (edgeRef !== undefined && !edges.has(edgeRef)) issues.add(faultPath, `Edge "${edgeRef}" does not exist.`)
      else if (edgeRef !== undefined && edges.get(edgeRef)?.kind === 'draft') issues.add(faultPath, `Edge "${edgeRef}" is a draft connection, which is not simulated.`)
      if (fault.type === 'brokerDelay' && nodes.get(fault.nodeId)?.kind !== 'broker') {
        issues.add(`${faultPath}/nodeId`, `Node "${fault.nodeId}" is not a broker.`)
      }
      if (fault.type === 'dbSlowdown' && nodes.get(fault.nodeId)?.kind !== 'database') {
        issues.add(`${faultPath}/nodeId`, `Node "${fault.nodeId}" is not a database.`)
      }
    })
  })

  const overridden = new Set<string>()
  doc.implementation.overrides.forEach((override, i) => {
    const path = `/implementation/overrides/${i}/nodeId`
    if (!nodes.has(override.nodeId)) issues.add(path, `Node "${override.nodeId}" does not exist.`)
    else if (overridden.has(override.nodeId)) issues.add(path, `Node "${override.nodeId}" has two overrides.`)
    overridden.add(override.nodeId)
  })
  doc.implementation.deployment.mapping.forEach((mapping, i) => {
    if (!nodes.has(mapping.nodeId)) {
      issues.add(`/implementation/deployment/mapping/${i}/nodeId`, `Node "${mapping.nodeId}" does not exist.`)
    }
  })

  checkDesign(issues, doc, nodes, edges)

  return issues.items
}
