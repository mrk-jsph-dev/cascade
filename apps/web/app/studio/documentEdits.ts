// Pure, immutable helpers for changing a document. Each returns a new document and shares every
// part it did not change, so undo snapshots stay cheap and unchanged nodes keep their identity
// (the canvas re-renders only what changed).
import { canonicalNode } from './styles'
import type {
  Annotation, CascadeDocument, CloudService, Delivery, Design, DesignScope, Edge, GroupBounds, Layout, Node, NodePosition, Operation, OperationStep, Page, PipelineDesign,
} from '@cascade/model'
import { isAllowedEdge } from './connectionRules'
import { layoutOf, pageOf } from './pages'
import { areaOfDrawing, NODE_HEIGHT, NODE_WIDTH, sizeOf, spanOf } from './placement'

export { layoutOf, pageOf, NODE_HEIGHT, NODE_WIDTH, sizeOf }

/** The longest name the document format allows. */
export const NAME_MAX_LENGTH = 80

/** Space between a group's border and its members; the top includes room for the group's label. */
export const GROUP_PADDING = 24
export const GROUP_LABEL_SPACE = 28

const COORDINATE_LIMIT = 100_000

export type ServiceLike = Extract<Node, { kind: 'service' | 'worker' }>

export function isServiceLike(node: Node | undefined): node is ServiceLike {
  return node?.kind === 'service' || node?.kind === 'worker'
}

export function operationsOf(node: Node): readonly Operation[] {
  return isServiceLike(node) ? node.spec.operations : []
}

/** Lower-case kebab-case slug from a display name; "Order Service" → "order-service". */
export function slugify(name: string): string {
  const parts = name.normalize('NFKD').toLowerCase().match(/[a-z0-9]+/g) ?? []
  if (parts.length === 0) return 'component'
  let slug = parts.join('-')
  // A slug starts with a letter and is at most 40 characters.
  if (!/^[a-z]/.test(slug)) slug = `c-${slug}`.replace(/-$/, '')
  return slug.slice(0, 40).replace(/-+$/, '') || 'component'
}

/**
 * `base`, or `base 2`, `base 3`… whichever is not in `taken`. The separator is a space for display
 * names, empty for identifiers (Operation2) and a hyphen for channel names and paths.
 */
export function uniqueName(base: string, taken: Iterable<string>, separator = ' '): string {
  const used = new Set(taken)
  if (!used.has(base)) return base
  for (let i = 2; ; i++) {
    const candidate = `${base}${separator}${i}`
    if (!used.has(candidate)) return candidate
  }
}

/** `slug`, or `slug-2`… whichever is unused, kept within the 40-character limit. */
export function uniqueSlug(slug: string, taken: Iterable<string>): string {
  const used = new Set(taken)
  if (!used.has(slug)) return slug
  for (let i = 2; ; i++) {
    const suffix = `-${i}`
    const candidate = `${slug.slice(0, 40 - suffix.length).replace(/-+$/, '')}${suffix}`
    if (!used.has(candidate)) return candidate
  }
}

/** PascalCase identifier from free text, for operation and contract names: "place order" → "PlaceOrder". */
export function toIdentifier(text: string, fallback: string): string {
  const words = text.normalize('NFKD').match(/[A-Za-z0-9]+/g) ?? []
  const joined = words.map(w => w[0]!.toUpperCase() + w.slice(1)).join('')
  const identifier = joined.replace(/^[0-9]+/, '').slice(0, 64)
  return identifier || fallback
}

export function clampCoordinate(value: number): number {
  return Math.max(-COORDINATE_LIMIT, Math.min(COORDINATE_LIMIT, Math.round(value)))
}

export function findNode(doc: CascadeDocument, id: string): Node | undefined {
  return doc.nodes.find(node => node.id === id)
}

export function findEdge(doc: CascadeDocument, id: string): Edge | undefined {
  return doc.edges.find(edge => edge.id === id)
}

export function replaceNode(doc: CascadeDocument, id: string, update: (node: Node) => Node): CascadeDocument {
  let changed = false
  const nodes = doc.nodes.map((node) => {
    if (node.id !== id) return node
    const next = update(node)
    changed ||= next !== node
    return next
  })
  return changed ? { ...doc, nodes } : doc
}

export function replaceEdge(doc: CascadeDocument, id: string, update: (edge: Edge) => Edge): CascadeDocument {
  let changed = false
  const edges = doc.edges.map((edge) => {
    if (edge.id !== id) return edge
    const next = update(edge)
    changed ||= next !== edge
    return next
  })
  return changed ? { ...doc, edges } : doc
}

/** Replaces one operation of a service or worker. */
export function replaceOperation(doc: CascadeDocument, nodeId: string, operationId: string, update: (operation: Operation) => Operation): CascadeDocument {
  return replaceNode(doc, nodeId, (node) => {
    if (!isServiceLike(node)) return node
    const operations = node.spec.operations.map(op => (op.id === operationId ? update(op) : op))
    return { ...node, spec: { ...node.spec, operations } } as Node
  })
}

/**
 * Sets or clears a node's group, keeping the schema's property order (groupId follows slug, color
 * follows groupId).
 */
export function withGroupId(node: Node, groupId: string | undefined): Node {
  return canonicalNode(node, { groupId: groupId ?? null })
}

/** Replaces one page, sharing the others. */
export function replacePage(doc: CascadeDocument, pageId: string, update: (page: Page) => Page): CascadeDocument {
  let changed = false
  const pages = doc.pages.map((page) => {
    if (page.id !== pageId) return page
    const next = update(page)
    changed ||= next !== page
    return next
  })
  return changed ? { ...doc, pages } : doc
}

/** The ids of the pages that show a component, in page order. */
export function pagesShowing(doc: CascadeDocument, nodeId: string): Page[] {
  return doc.pages.filter(page => page.layout.nodes.some(p => p.nodeId === nodeId))
}

/**
 * Sets positions for the given nodes on one page, adding entries (showing the node there) for
 * nodes the page did not show. A component that moves keeps its size and layer.
 */
export function setPositions(doc: CascadeDocument, positions: ReadonlyArray<{ nodeId: string, x: number, y: number }>, pageId?: string): CascadeDocument {
  const page = pageOf(doc, pageId)
  const next = new Map<string, NodePosition>(positions.map(p => [p.nodeId, { nodeId: p.nodeId, x: clampCoordinate(p.x), y: clampCoordinate(p.y) }]))
  const nodes = page.layout.nodes.map((p) => {
    const moved = next.get(p.nodeId)
    if (!moved) return p
    next.delete(p.nodeId)
    return moved.x === p.x && moved.y === p.y ? p : { ...p, x: moved.x, y: moved.y }
  })
  nodes.push(...next.values())
  return refitGroups(replacePage(doc, page.id, current => ({ ...current, layout: { ...current.layout, nodes } })))
}

/**
 * Makes every group's frame reach around the members each page shows. A frame grows for them and
 * never shrinks by itself, so the room in it stays when a member moves or leaves; the groups in
 * `tight` are fitted closely around their members instead.
 */
export function refitGroups(doc: CascadeDocument, tight: ReadonlySet<string> = new Set()): CascadeDocument {
  let changed = false
  const pages = doc.pages.map((page) => {
    const layout = refitLayout(doc, page, tight)
    if (layout === page.layout) return page
    changed = true
    return { ...page, layout }
  })
  return changed ? { ...doc, pages } : doc
}

/**
 * `after` with the frames `before` had, reaching around the members they have now. A drag moves its
 * items and changes their groups one after the other, and a frame must not grow for an item that
 * is about to leave it.
 */
export function withFramesOf(before: CascadeDocument, after: CascadeDocument): CascadeDocument {
  if (before === after) return after
  const frames = new Map(before.pages.flatMap(page => page.layout.groups.map(g => [`${page.id}:${g.groupId}`, g] as const)))
  return refitGroups({
    ...after,
    pages: after.pages.map(page => ({ ...page, layout: { ...page.layout, groups: page.layout.groups.map(g => frames.get(`${page.id}:${g.groupId}`) ?? g) } })),
  })
}

/** Whether a group's frame reaches around a drawing. An attached arrow follows what it is attached to, so it takes no room of its own. */
const takesRoom = (a: Annotation) => !a.start && !a.end

/** The least a group's frame can be on a page: the area of the members it shows, with some space around them. */
export function roomOf(doc: CascadeDocument, { layout, annotations }: Page, groupId: string): Box | undefined {
  const positions = new Map(layout.nodes.map(p => [p.nodeId, p]))
  const placedServices = new Map(layout.services?.map(p => [p.serviceId, p]))
  const placedStages = new Map(layout.stages?.map(p => [p.stageId, p]))
  const { services, pipeline } = doc.design.delivery
  const members = [
    ...doc.nodes.filter(n => n.groupId === groupId).map(n => positions.get(n.id)),
    ...services.filter(s => s.groupId === groupId).map(s => placedServices.get(s.id)),
    ...pipeline.stages.filter(s => s.groupId === groupId).map(s => placedStages.get(s.id)),
  ].filter(p => p !== undefined)
  const area = spanOf([
    ...members.map(p => ({ x: p.x, y: p.y, ...sizeOf(p) })),
    ...annotations.filter(a => a.groupId === groupId && takesRoom(a)).map(areaOfDrawing),
  ])
  return area && {
    x: clampCoordinate(area.x - GROUP_PADDING),
    y: clampCoordinate(area.y - GROUP_PADDING - GROUP_LABEL_SPACE),
    width: area.width + 2 * GROUP_PADDING,
    height: area.height + 2 * GROUP_PADDING + GROUP_LABEL_SPACE,
  }
}

function refitLayout(doc: CascadeDocument, page: Page, tight: ReadonlySet<string>): Layout {
  const { layout } = page
  if (doc.groups.length === 0 && layout.groups.length === 0) return layout
  const bounds: GroupBounds[] = []
  for (const group of doc.groups) {
    const needed = roomOf(doc, page, group.id)
    if (!needed) continue
    const previous = layout.groups.find(g => g.groupId === group.id)
    const { x, y, width, height } = previous && !tight.has(group.id) ? spanOf([previous, needed])! : needed
    const fitted = { groupId: group.id, x, y, width: Math.min(width, COORDINATE_LIMIT), height: Math.min(height, COORDINATE_LIMIT) }
    bounds.push(previous && previous.x === fitted.x && previous.y === fitted.y && previous.width === fitted.width && previous.height === fitted.height ? previous : { ...fitted, ...(previous?.collapsed ? { collapsed: true } : {}) })
  }
  const unchanged = bounds.length === layout.groups.length && bounds.every((b, i) => b === layout.groups[i])
  return unchanged ? layout : { ...layout, groups: bounds }
}

function stepEdgeKind(step: OperationStep): Edge['kind'] {
  switch (step.type) {
    case 'call': return 'http'
    case 'publish': return 'publish'
    case 'query': return 'persistence'
    default: return 'cache'
  }
}

function channelExists(nodes: ReadonlyMap<string, Node>, nodeId: string, channelId: string): boolean {
  const node = nodes.get(nodeId)
  return node?.kind === 'broker' && node.spec.channels.some(c => c.id === channelId)
}

/**
 * Removes everything that refers to something no longer in the document, repeating until nothing
 * changes (removing an edge can orphan the operation it triggered, which can orphan calls to it).
 * Deletions run through this so the document always passes the integrity check that runs when a
 * project is opened.
 */
export function pruneDangling(input: CascadeDocument): CascadeDocument {
  let doc = input
  for (let pass = 0; pass < 16; pass++) {
    const next = prunePass(doc)
    if (next === doc) return refitGroups(doc)
    doc = next
  }
  return refitGroups(doc)
}

function prunePass(doc: CascadeDocument): CascadeDocument {
  const nodes = new Map(doc.nodes.map(n => [n.id, n]))
  const contracts = new Set(doc.contracts.map(c => c.id))

  const edges = doc.edges.filter((edge) => {
    const source = nodes.get(edge.source.nodeId)
    const target = nodes.get(edge.target.nodeId)
    if (!source || !target || !isAllowedEdge(edge.kind, source.kind, target.kind)) return false
    if (edge.kind === 'publish') return channelExists(nodes, edge.target.nodeId, edge.target.channelId)
    if (edge.kind === 'consume') return channelExists(nodes, edge.source.nodeId, edge.source.channelId)
    return true
  })
  const edgeById = new Map(edges.map(e => [e.id, e]))

  const groupIds = new Set(doc.groups.map(g => g.id))
  const prunedNodes = doc.nodes.map((node) => {
    let next = node.groupId !== undefined && !groupIds.has(node.groupId) ? withGroupId(node, undefined) : node
    if (isServiceLike(next)) {
      const operations = pruneOperations(next, next.spec.operations, edgeById, nodes, contracts)
      if (operations !== next.spec.operations) next = { ...next, spec: { ...next.spec, operations } } as Node
    }
    return next
  })
  const nodesAfter = new Map(prunedNodes.map(n => [n.id, n]))

  const design = pruneDesign(doc, nodesAfter, edgeById, groupIds)
  const serviceIds = new Set(design.delivery.services.map(s => s.id))
  const stageIds = new Set(design.delivery.pipeline.stages.map(s => s.id))
  const usedGroups = new Set([...prunedNodes, ...design.delivery.services, ...design.delivery.pipeline.stages, ...doc.pages.flatMap(p => p.annotations)].map(item => item.groupId).filter(id => id !== undefined))
  const pageIds = new Set(doc.pages.map(p => p.id))
  const groups = doc.groups
    .filter(g => usedGroups.has(g.id))
    .map(g => (g.linkPageId === undefined || pageIds.has(g.linkPageId) ? g : { id: g.id, name: g.name, ...(g.style ? { style: g.style } : {}) }))

  const next: CascadeDocument = {
    ...doc,
    design,
    nodes: prunedNodes,
    edges,
    groups,
    pages: prunePages(doc, nodesAfter, serviceIds, stageIds, new Set(groups.map(g => g.id))),
    implementation: {
      ...doc.implementation,
      overrides: doc.implementation.overrides.filter(o => nodesAfter.has(o.nodeId)),
      deployment: { ...doc.implementation.deployment, mapping: doc.implementation.deployment.mapping.filter(m => nodesAfter.has(m.nodeId)) },
    },
  }
  return sameDocument(doc, next) ? doc : next
}

function pruneOperations(
  node: Node,
  operations: readonly Operation[],
  edges: ReadonlyMap<string, Edge>,
  nodes: ReadonlyMap<string, Node>,
  contracts: ReadonlySet<string>,
): Operation[] {
  let changed = false
  const kept: Operation[] = []
  for (const op of operations) {
    const trigger = op.trigger
    if (trigger.type === 'message') {
      const edge = edges.get(trigger.edgeId)
      if (edge?.kind !== 'consume' || edge.target.nodeId !== node.id || !contracts.has(trigger.contractId)) {
        changed = true
        continue
      }
    }
    const steps = op.steps.filter((step) => {
      const edge = edges.get(step.edgeId)
      if (edge?.kind !== stepEdgeKind(step) || edge.source.nodeId !== node.id) return false
      if (step.type === 'publish' && !contracts.has(step.contractId)) return false
      if (step.type === 'call') {
        const target = nodes.get(edge.target.nodeId)
        if (isServiceLike(target)) return step.operationId !== undefined && target.spec.operations.some(o => o.id === step.operationId)
        return step.operationId === undefined
      }
      return true
    })
    let next = steps.length === op.steps.length ? op : { ...op, steps }
    if (trigger.type === 'http') {
      const request = trigger.requestContractId !== undefined && !contracts.has(trigger.requestContractId)
      const response = trigger.responseContractId !== undefined && !contracts.has(trigger.responseContractId)
      if (request || response) {
        const { type, method, path, requestContractId, responseContractId } = trigger
        next = {
          ...next,
          trigger: {
            type, method, path,
            ...(request ? {} : requestContractId !== undefined ? { requestContractId } : {}),
            ...(response ? {} : responseContractId !== undefined ? { responseContractId } : {}),
          },
        }
      }
    }
    changed ||= next !== op
    kept.push(next)
  }
  return changed ? kept : (operations as Operation[])
}

/**
 * Drops design records about components and connections that no longer exist: their
 * responsibilities, application membership, scoped selections, cloud service links and decision references. A
 * scoped item has no meaning without its target, so it goes with it; undo restores both.
 */
function pruneDesign(doc: CascadeDocument, nodes: ReadonlyMap<string, Node>, edges: ReadonlyMap<string, Edge>, groups: ReadonlySet<string>): Design {
  const { design } = doc
  const applicationIds = new Set(design.applications.map(app => app.id))
  const inScope = (scope: DesignScope): boolean => {
    if (scope.level === 'system' || scope.targetId === undefined) return true
    if (scope.level === 'component') return nodes.has(scope.targetId)
    if (scope.level === 'connection') return edges.has(scope.targetId)
    return applicationIds.has(scope.targetId)
  }
  const filterIfChanged = <T>(items: T[], keep: (item: T) => boolean): T[] => {
    const kept = items.filter(keep)
    return kept.length === items.length ? items : kept
  }

  const components = filterIfChanged(design.components, c => nodes.has(c.nodeId))
  const applications = design.applications.map((app) => {
    const nodeIds = filterIfChanged(app.nodeIds, id => nodes.has(id))
    return nodeIds === app.nodeIds ? app : { ...app, nodeIds }
  })
  const technologies = filterIfChanged(design.technologies, item => inScope(item.scope))
  const patterns = filterIfChanged(design.patterns, item => inScope(item.scope))
  const qualityRequirements = filterIfChanged(design.qualityRequirements, item => inScope(item.scope))

  const designIds = new Set([
    ...applicationIds, ...technologies.map(i => i.id), ...patterns.map(i => i.id), ...qualityRequirements.map(i => i.id),
    ...design.decisions.map(i => i.id), ...design.constraints.map(i => i.id), ...design.assumptions.map(i => i.id),
  ])
  const decisions = design.decisions.map((decision) => {
    const relatedIds = filterIfChanged(decision.relatedIds, id => nodes.has(id) || edges.has(id) || designIds.has(id))
    return relatedIds === decision.relatedIds ? decision : { ...decision, relatedIds }
  })

  const delivery = pruneDelivery(design.delivery, nodes, groups, new Set(doc.pages.flatMap(p => p.layout.services?.map(s => s.serviceId) ?? [])))
  const unchanged = components === design.components
    && delivery === design.delivery
    && applications.every((app, i) => app === design.applications[i])
    && technologies === design.technologies
    && patterns === design.patterns
    && qualityRequirements === design.qualityRequirements
    && decisions.every((decision, i) => decision === design.decisions[i])
  return unchanged ? design : { ...design, components, applications, technologies, patterns, qualityRequirements, decisions, delivery }
}

/** A service with nothing of its own: it only says where one or more components run. */
function isOnlyHost(service: CloudService): boolean {
  return service.name === undefined && service.customService === undefined && service.notes === undefined
    && service.groupId === undefined && service.environments.length === 0
}

/**
 * Unlinks removed components from the services that ran them, and drops connections, group links and
 * environment differences whose other side is gone. A service on no page that was only a removed
 * component's host would be seen by nobody, so it goes with the component.
 */
function pruneDelivery(delivery: Delivery, nodes: ReadonlyMap<string, Node>, groups: ReadonlySet<string>, placed: ReadonlySet<string>): Delivery {
  const environments = new Set(delivery.environments.map(e => e.id))
  let changed = false
  const services = delivery.services.flatMap((service) => {
    const nodeIds = service.nodeIds.filter(id => nodes.has(id))
    const kept = service.environments.filter(e => environments.has(e.environmentId))
    const groupGone = service.groupId !== undefined && !groups.has(service.groupId)
    if (nodeIds.length === service.nodeIds.length && kept.length === service.environments.length && !groupGone) return [service]
    changed = true
    if (nodeIds.length === 0 && service.nodeIds.length > 0 && !placed.has(service.id) && isOnlyHost(service)) return []
    const next = { ...service, nodeIds, environments: kept }
    if (groupGone) delete next.groupId
    return [next]
  })
  const ids = new Set(services.map(s => s.id))
  const connections = delivery.connections.filter(c => ids.has(c.from) && ids.has(c.to))
  const pipeline = prunePipeline(delivery.pipeline, nodes, groups)
  if (!changed && connections.length === delivery.connections.length && pipeline === delivery.pipeline) return delivery
  return { ...delivery, services, connections, pipeline }
}

/** Clears removed components from the steps that name them, and removed groups from the stages. */
function prunePipeline(pipeline: PipelineDesign, nodes: ReadonlyMap<string, Node>, groups: ReadonlySet<string>): PipelineDesign {
  let changed = false
  const stages = pipeline.stages.map((stage) => {
    const groupGone = stage.groupId !== undefined && !groups.has(stage.groupId)
    if (!groupGone && stage.steps.every(step => step.nodeId === undefined || nodes.has(step.nodeId))) return stage
    changed = true
    const next = {
      ...stage,
      steps: stage.steps.map((step) => {
        if (step.nodeId === undefined || nodes.has(step.nodeId)) return step
        const { nodeId: _gone, ...rest } = step
        return rest
      }),
    }
    if (groupGone) delete next.groupId
    return next
  })
  return changed ? { ...pipeline, stages } : pipeline
}

/**
 * Drops positions of removed components, services and stages, and bounds of removed groups from every page, and links
 * (on notes and groups) to pages that no longer exist. Pages that lose nothing are shared.
 */
function prunePages(doc: CascadeDocument, nodes: ReadonlyMap<string, Node>, services: ReadonlySet<string>, stages: ReadonlySet<string>, groups: ReadonlySet<string>): Page[] {
  const pageIds = new Set(doc.pages.map(p => p.id))
  return doc.pages.map((page) => {
    const nodesKept = page.layout.nodes.filter(p => nodes.has(p.nodeId))
    const servicesKept = page.layout.services?.filter(p => services.has(p.serviceId))
    const stagesKept = page.layout.stages?.filter(p => stages.has(p.stageId))
    const groupsKept = page.layout.groups.filter(g => groups.has(g.groupId))
    const linkGone = (a: Annotation) => a.linkPageId !== undefined && !pageIds.has(a.linkPageId)
    const groupGone = (a: Annotation) => a.groupId !== undefined && !groups.has(a.groupId)
    const annotations = page.annotations.some(a => linkGone(a) || groupGone(a))
      ? page.annotations.map((annotation) => {
          const next = { ...annotation }
          if (linkGone(annotation)) delete next.linkPageId
          if (groupGone(annotation)) delete next.groupId
          return next
        })
      : page.annotations
    if (nodesKept.length === page.layout.nodes.length && servicesKept?.length === page.layout.services?.length && stagesKept?.length === page.layout.stages?.length && groupsKept.length === page.layout.groups.length && annotations === page.annotations) return page
    return { ...page, layout: { ...page.layout, nodes: nodesKept, ...(servicesKept ? { services: servicesKept } : {}), ...(stagesKept ? { stages: stagesKept } : {}), groups: groupsKept }, annotations }
  })
}

function sameDocument(a: CascadeDocument, b: CascadeDocument): boolean {
  return a.design === b.design
    && a.edges.length === b.edges.length
    && a.nodes.every((n, i) => n === b.nodes[i])
    && a.groups.length === b.groups.length
    && a.groups.every((g, i) => g === b.groups[i])
    && a.pages.every((p, i) => p === b.pages[i])
    && a.implementation.overrides.length === b.implementation.overrides.length
    && a.implementation.deployment.mapping.length === b.implementation.deployment.mapping.length
}
