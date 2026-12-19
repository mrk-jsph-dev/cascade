// Referential integrity of a schema-valid document: ids are unique in their scope and every
// reference resolves to an entity of the right kind. Semantic rules (which connections are
// allowed, practice rules) belong to the engine's validator and are not checked here.
import { MAX_REPORTED_ISSUES } from './limits'
import type { CascadeDocument, Edge, Node, Operation, OperationStep } from './generated/types'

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

  const placed = new Set<string>()
  doc.layout.nodes.forEach((position, i) => {
    const path = `/layout/nodes/${i}/nodeId`
    if (!nodes.has(position.nodeId)) issues.add(path, `Node "${position.nodeId}" does not exist.`)
    else if (placed.has(position.nodeId)) issues.add(path, `Node "${position.nodeId}" is positioned twice.`)
    placed.add(position.nodeId)
  })
  const boxed = new Set<string>()
  doc.layout.groups.forEach((bounds, i) => {
    const path = `/layout/groups/${i}/groupId`
    if (!groupIds.has(bounds.groupId)) issues.add(path, `Group "${bounds.groupId}" does not exist.`)
    else if (boxed.has(bounds.groupId)) issues.add(path, `Group "${bounds.groupId}" has two bounds.`)
    boxed.add(bounds.groupId)
  })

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

  return issues.items
}
