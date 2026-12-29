// Copying items of a page: components, services, stages, their connections and drawings, together.
// What is copied can be pasted in the same project or another one. On the clipboard it is a small
// Cascade document of its own, so pasted data goes through every check an imported file does
// before any of it is used.
import {
  createBlankDocument, createId, importDocument, MAX_ANNOTATIONS_PER_PAGE, MAX_CLOUD_CONNECTIONS, MAX_CONTRACTS, MAX_EDGES, MAX_GROUPS, MAX_NODES, MAX_SERVICES, MAX_STAGES, serializeDocument,
  type Annotation, type ArrowEnd, type CascadeDocument, type Channel, type CloudService, type DeliveryEnvironment, type DesignScope, type Edge, type GroupBounds, type Node, type OperationStep, type Page, type PipelineStage, type Provenance,
} from '@cascade/model'
import type { StudioSelection } from '~/composables/useStudio'
import { withArrowEnds } from './arrowRouting'
import { cardsOf, WHOLE_PAGE } from './cardIds'
import { canonicalService, canonicalStage, cardKey, groupMembers, itemsInGroup, placesOn, regroup, withDelivery, withPlaces, type Box, type CardKind, type CardPlace, type CardRef } from './cards'
import { CommandError, type Command, type IdSource } from './commands'
import { clampCoordinate, isServiceLike, NAME_MAX_LENGTH, operationsOf, pageOf, pruneDangling, refitGroups, replacePage, sizeOf, slugify, uniqueName, uniqueSlug, withGroupId } from './documentEdits'
import { canonicalAnnotation } from './styles'

/** The clipboard's type for copied items; other apps get the items' text instead. */
export const CLIPBOARD_TYPE = 'application/x-cascade-items'

/** Copied items, with everything they refer to in the document they came from. */
export interface Piece {
  source: CascadeDocument
  /** The copied cards at their places. */
  places: readonly CardPlace[]
  annotations: readonly Annotation[]
  /** The frames of the groups that are copied whole. */
  frames: readonly GroupBounds[]
}

/** What a selection copies: a group stands for its cards, and an arrow goes along when both its ends do. */
export function copyItems(doc: CascadeDocument, selection: StudioSelection, pageId: string): Piece | undefined {
  const page = pageOf(doc, pageId)
  if (selection.groupId === WHOLE_PAGE) return copyWhole(doc, page)
  const grouped = selection.groupId ? itemsInGroup(doc, page, selection.groupId) : []
  const cards = new Set([...cardsOf(selection), ...grouped.filter((item): item is CardRef => item.kind !== 'shape')].map(cardKey))
  const shapes = new Set([...selection.annotationIds ?? [], ...grouped.filter(item => item.kind === 'shape').map(item => item.id)])
  const copied = (end: ArrowEnd | undefined): boolean => !!end && (end.kind === 'shape' ? shapes.has(end.id) : end.kind === 'group' ? itemsInGroup(doc, page, end.id).every(item => copied(item)) : cards.has(cardKey({ kind: end.kind, id: end.id })))
  const places = placesOn(page).filter(p => cards.has(cardKey(p)))
  const annotations = page.annotations.filter(a => shapes.has(a.id) || (copied(a.start) && copied(a.end)))
  const frames = page.layout.groups.filter(g => itemsInGroup(doc, page, g.groupId).every(copied))
  return places.length + annotations.length === 0 ? undefined : { source: doc, places, annotations, frames }
}

/**
 * A page shown as one card is copied as that card: a closed group with its name, which can stand
 * beside others and be joined to them. An item is in one group at most, so the groups inside end.
 */
function copyWhole(doc: CascadeDocument, page: Page): Piece | undefined {
  const items = itemsInGroup(doc, page, WHOLE_PAGE)
  if (items.length === 0) return undefined
  const id = createId()
  const name = doc.pages.length === 1 ? doc.name : page.name
  const source = regroup({ ...doc, groups: [...doc.groups, { id, name }] }, new Map(items.map(item => [`${item.kind}:${item.id}`, id])), page.id)
  const copied = pageOf(source, page.id)
  return { source, places: placesOn(copied), annotations: copied.annotations, frames: copied.layout.groups.map(g => ({ ...g, collapsed: true as const })) }
}

const idsOf = (piece: Piece, kind: CardKind) => new Set(piece.places.filter(p => p.kind === kind).map(p => p.id))

/** The box around the copied items. */
export function pieceBounds({ places, annotations }: Piece): Box {
  const corners = [
    ...places.flatMap(p => [p, { x: p.x + sizeOf(p).width, y: p.y + sizeOf(p).height }]),
    ...annotations.flatMap(a => a.points ?? [{ x: a.x ?? 0, y: a.y ?? 0 }, { x: (a.x ?? 0) + (a.width ?? 0), y: (a.y ?? 0) + (a.height ?? 0) }]),
  ]
  const x = Math.min(...corners.map(c => c.x))
  const y = Math.min(...corners.map(c => c.y))
  return { x, y, width: Math.max(...corners.map(c => c.x)) - x, height: Math.max(...corners.map(c => c.y)) - y }
}

// ---- To and from the clipboard

/** The copied items as a document with one page that shows them and nothing else. */
export function pieceDocument(piece: Piece, provenance: Provenance): CascadeDocument {
  const { source, places, annotations, frames } = piece
  const [nodes, services, stages] = [idsOf(piece, 'component'), idsOf(piece, 'service'), idsOf(piece, 'stage')]
  const blank = createBlankDocument({ name: 'Copied items', style: null, provenance })
  const page = blank.pages[0]!
  const { delivery } = source.design
  return pruneDangling({
    ...blank,
    // Kept, so that a paste into the same project can tell.
    id: source.id,
    nodes: source.nodes.filter(n => nodes.has(n.id)),
    edges: source.edges.filter(e => nodes.has(e.source.nodeId) && nodes.has(e.target.nodeId)),
    groups: source.groups.map(({ linkPageId: _link, ...group }) => group),
    contracts: source.contracts,
    pages: [{
      ...withFrames(withPlaces(page, places), frames),
      annotations: annotations.map(a => freed(a, new Set([...places.map(cardKey), ...annotations.map(x => `shape:${x.id}`), ...source.groups.map(g => `group:${g.id}`)]))),
    }],
    design: {
      ...blank.design,
      components: source.design.components,
      technologies: source.design.technologies.filter(t => ownScope(t.scope)),
      patterns: source.design.patterns.filter(t => ownScope(t.scope)),
      qualityRequirements: source.design.qualityRequirements.filter(t => ownScope(t.scope)),
      delivery: {
        ...blank.design.delivery,
        ...(delivery.target ? { target: delivery.target, targetDecision: delivery.targetDecision } : {}),
        environments: delivery.environments,
        services: delivery.services.filter(s => services.has(s.id)),
        connections: delivery.connections.filter(c => services.has(c.from) && services.has(c.to)),
        pipeline: {
          platformDecision: { status: 'unresolved' },
          stages: delivery.pipeline.stages.filter(s => stages.has(s.id)).map(({ runsOn: _runsOn, ...s }) => ({ ...s, dependsOn: s.dependsOn.filter(id => stages.has(id)) })),
        },
      },
    },
  })
}

/** The page with these frames as well. */
const withFrames = (page: Page, frames: readonly GroupBounds[]): Page => ({ ...page, layout: { ...page.layout, groups: [...page.layout.groups, ...frames] } })

/** About one component or connection, rather than an application or the whole system. */
const ownScope = (scope: DesignScope) => scope.level === 'component' || scope.level === 'connection'

/** The drawing without links to other pages, and attached only to what `keys` holds. */
function freed(annotation: Annotation, keys: ReadonlySet<string>): Annotation {
  const { linkPageId: _link, ...a } = annotation
  if (a.shape !== 'arrow') return a
  const keep = (end: ArrowEnd | undefined) => (end && keys.has(`${end.kind}:${end.id}`) ? end : undefined)
  return withArrowEnds(a, a.points ?? [], keep(a.start), keep(a.end))
}

export const pieceText = (piece: Piece, provenance: Provenance): string => serializeDocument(pieceDocument(piece, provenance))

/** What other apps get: the names and texts of the items, a line each. */
export function plainText({ source, places, annotations }: Piece): string {
  const nodes = new Map(source.nodes.map(n => [n.id, n.name]))
  const services = new Map(source.design.delivery.services.map(s => [s.id, s.name ?? s.customService]))
  const stages = new Map(source.design.delivery.pipeline.stages.map(s => [s.id, s.name]))
  const names = places.map(p => ({ component: nodes, service: services, stage: stages })[p.kind].get(p.id))
  return [...names, ...annotations.map(a => a.text)].filter(Boolean).join('\n')
}

/** The items in clipboard text that came from Cascade; undefined when it is anything else, or not valid. */
export async function readPiece(text: string): Promise<Piece | undefined> {
  const result = await importDocument(text)
  if (!result.ok) return undefined
  const { document } = result
  const page = document.pages[0]!
  const places = placesOn(page)
  return places.length + page.annotations.length === 0 ? undefined : { source: document, places, annotations: page.annotations, frames: page.layout.groups }
}

// ---- Pasting

/** The copies' ids, made once so that redo recreates the same items. */
function allocateIds(piece: Piece, newId: IdSource) {
  const { source, annotations } = piece
  const fresh = <T extends { id: string }>(items: readonly T[], when: (item: T) => boolean = () => true) => new Map(items.filter(when).map(item => [item.id, newId()]))
  const [nodeIds, serviceIds, stageIds] = [idsOf(piece, 'component'), idsOf(piece, 'service'), idsOf(piece, 'stage')]
  const nodes = source.nodes.filter(n => nodeIds.has(n.id))
  const { services, connections, pipeline } = source.design.delivery
  const edges = fresh(source.edges, e => nodeIds.has(e.source.nodeId) && nodeIds.has(e.target.nodeId))
  const own = <T extends { id: string, scope: DesignScope }>(items: readonly T[]) => fresh(items, item => ownScope(item.scope) && (nodeIds.has(item.scope.targetId!) || edges.has(item.scope.targetId!)))
  return {
    nodes: fresh(nodes),
    edges,
    operations: new Map(nodes.map(node => [node.id, fresh(operationsOf(node))])),
    channels: new Map(nodes.map(node => [node.id, fresh(node.kind === 'broker' ? node.spec.channels : [])])),
    services: fresh(services, s => serviceIds.has(s.id)),
    connections: fresh(connections, c => serviceIds.has(c.from) && serviceIds.has(c.to)),
    stages: fresh(pipeline.stages, s => stageIds.has(s.id)),
    steps: new Map(pipeline.stages.filter(s => stageIds.has(s.id)).map(s => [s.id, fresh(s.steps)])),
    annotations: fresh(annotations),
    // Only a group that is copied whole gets a copy.
    groups: fresh(source.groups, (group) => {
      const keys = new Set(piece.places.map(cardKey))
      const members = groupMembers(source, group.id)
      const drawings = source.pages.flatMap(page => page.annotations.filter(a => a.groupId === group.id))
      const copied = new Set(annotations.map(a => a.id))
      return members.length + drawings.length > 0 && members.every(card => keys.has(cardKey(card))) && drawings.every(a => copied.has(a.id))
    }),
    contracts: fresh(source.contracts),
    technologies: own(source.design.technologies),
    patterns: own(source.design.patterns),
    qualityRequirements: own(source.design.qualityRequirements),
  }
}

type CopyIds = ReturnType<typeof allocateIds>

function copyEdge(edge: Edge, ids: CopyIds): Edge {
  const id = ids.edges.get(edge.id)!
  const source = { nodeId: ids.nodes.get(edge.source.nodeId)! }
  const target = { nodeId: ids.nodes.get(edge.target.nodeId)! }
  if (edge.kind === 'publish') return { ...edge, id, source, target: { ...target, channelId: ids.channels.get(edge.target.nodeId)!.get(edge.target.channelId)! } }
  if (edge.kind === 'consume') return { ...edge, id, source: { ...source, channelId: ids.channels.get(edge.source.nodeId)!.get(edge.source.channelId)! }, target }
  return { ...edge, id, source, target }
}

function copyNode(node: Node, name: string, slug: string, piece: Piece, ids: CopyIds, contract: (id: string) => string): Node {
  const identity = { id: ids.nodes.get(node.id)!, name, slug }
  if (node.kind === 'broker') {
    const [first, ...rest] = node.spec.channels
    const copy = (channel: Channel) => ({ ...channel, id: ids.channels.get(node.id)!.get(channel.id)! })
    return { ...node, ...identity, spec: { ...node.spec, channels: [copy(first), ...rest.map(copy)] } }
  }
  if (node.kind === 'trafficSource') return { ...node, ...identity, spec: {} }
  if (!isServiceLike(node)) return { ...node, ...identity }
  const edges = new Map(piece.source.edges.map(e => [e.id, e]))
  const operations = node.spec.operations.flatMap((operation) => {
    const { trigger } = operation
    // An operation started by a message goes with the connection that brings the message.
    if (trigger.type === 'message' && !ids.edges.has(trigger.edgeId)) return []
    return [{
      ...operation,
      id: ids.operations.get(node.id)!.get(operation.id)!,
      trigger: trigger.type === 'message'
        ? { ...trigger, edgeId: ids.edges.get(trigger.edgeId)!, contractId: contract(trigger.contractId) }
        : {
            ...trigger,
            ...(trigger.requestContractId === undefined ? {} : { requestContractId: contract(trigger.requestContractId) }),
            ...(trigger.responseContractId === undefined ? {} : { responseContractId: contract(trigger.responseContractId) }),
          },
      steps: operation.steps.flatMap((step): OperationStep[] => {
        const edgeId = ids.edges.get(step.edgeId)
        if (edgeId === undefined) return []
        if (step.type === 'publish') return [{ ...step, edgeId, contractId: contract(step.contractId) }]
        if (step.type === 'call' && step.operationId) {
          const operationId = ids.operations.get(edges.get(step.edgeId)!.target.nodeId)?.get(step.operationId)
          return operationId === undefined ? [] : [{ ...step, edgeId, operationId }]
        }
        return [{ ...step, edgeId }]
      }),
    }]
  })
  return { ...node, ...identity, spec: { ...node.spec, operations } } as Node
}

/** `name`, or "name copy" when it is taken. */
function copyName(name: string, taken: Set<string>): string {
  const next = taken.has(name) ? uniqueName(`${name.slice(0, NAME_MAX_LENGTH - 8).trimEnd()} copy`, taken) : name
  taken.add(next)
  return next
}

function expectRoom(count: number, limit: number, what: string): void {
  if (count > limit) throw new CommandError(`Not enough room to paste: there can be at most ${limit} ${what}.`)
}

export interface Pasted {
  command: Command
  /** The copies, for selecting them. */
  selection: StudioSelection
}

/**
 * Adds copies of a piece to a page, moved by an offset from where the originals were. The copies are
 * joined to each other as the originals are, and to nothing else.
 */
export function pasteItems(piece: Piece, pageId: string, offset: { dx: number, dy: number }, label = 'Paste', newId: IdSource = createId): Pasted {
  const ids = allocateIds(piece, newId)
  const { source, places, annotations } = piece
  const groupId = (id: string | undefined) => (id === undefined ? undefined : ids.groups.get(id))
  const copied: Record<CardKind, ReadonlyMap<string, string>> = { component: ids.nodes, service: ids.services, stage: ids.stages }
  // Copies that are one group are selected as that group, so that it moves as one.
  const [only] = ids.groups.keys()
  const isGroup = only !== undefined && groupMembers(source, only).length === places.length && annotations.every(a => a.groupId === only || a.start || a.end)
  return {
    selection: isGroup
      ? { nodeIds: [], edgeIds: [], groupId: ids.groups.get(only) }
      : {
          nodeIds: [...ids.nodes.values()],
          edgeIds: [],
          ...(ids.services.size ? { serviceIds: [...ids.services.values()] } : {}),
          ...(ids.stages.size ? { stageIds: [...ids.stages.values()] } : {}),
          ...(ids.annotations.size ? { annotationIds: [...ids.annotations.values()] } : {}),
        },
    command: {
      label,
      apply(doc) {
        const page = pageOf(doc, pageId)
        const { delivery } = doc.design
        const { delivery: from } = source.design
        expectRoom(doc.nodes.length + ids.nodes.size, MAX_NODES, 'components')
        expectRoom(doc.edges.length + ids.edges.size, MAX_EDGES, 'connections')
        expectRoom(delivery.services.length + ids.services.size, MAX_SERVICES, 'services')
        expectRoom(doc.groups.length + ids.groups.size, MAX_GROUPS, 'groups')
        expectRoom(delivery.connections.length + ids.connections.size, MAX_CLOUD_CONNECTIONS, 'connections between services')
        expectRoom(delivery.pipeline.stages.length + ids.stages.size, MAX_STAGES, 'stages')
        expectRoom(page.annotations.length + ids.annotations.size, MAX_ANNOTATIONS_PER_PAGE, 'drawings on a page')

        // The project's own contracts and environments are used where it has them; others come along.
        const contracts = matched(source.contracts, doc.contracts, ids.contracts, doc.id === source.id)
        const environments = environmentsFor(source, doc)
        const names = new Set(doc.nodes.map(n => n.name))
        const slugs = new Set(doc.nodes.map(n => n.slug))
        const nodes = source.nodes.filter(n => ids.nodes.has(n.id)).map((node) => {
          const name = copyName(node.name, names)
          const slug = uniqueSlug(slugs.has(node.slug) ? slugify(name) : node.slug, slugs)
          slugs.add(slug)
          return copyNode(withGroupId(node, groupId(node.groupId)), name, slug, piece, ids, contracts.id)
        })
        const usedContracts = usedBy(nodes, contracts.added)
        expectRoom(doc.contracts.length + usedContracts.length, MAX_CONTRACTS, 'contracts')
        const serviceNames = new Set(delivery.services.flatMap(s => s.name ?? []))
        const stageNames = new Set(delivery.pipeline.stages.map(s => s.name))
        const services = from.services.filter(s => ids.services.has(s.id)).map((service): CloudService => canonicalService({
          ...service,
          id: ids.services.get(service.id)!,
          name: service.name === undefined ? undefined : copyName(service.name, serviceNames),
          // A component runs on one service, so a copy runs only the components copied with it.
          nodeIds: service.nodeIds.flatMap(id => ids.nodes.get(id) ?? []),
          groupId: groupId(service.groupId),
          environments: service.environments.flatMap((e) => {
            const environmentId = environments.get(e.environmentId)
            return environmentId === undefined ? [] : [{ ...e, environmentId }]
          }),
        }))
        const here = new Set(doc.nodes.map(n => n.id))
        const stages = from.pipeline.stages.filter(s => ids.stages.has(s.id)).map((stage): PipelineStage => canonicalStage({
          ...stage,
          id: ids.stages.get(stage.id)!,
          name: copyName(stage.name, stageNames),
          // In the same project a copy also waits for the stages its original waits for.
          dependsOn: stage.dependsOn.flatMap(id => ids.stages.get(id) ?? (doc.id === source.id && delivery.pipeline.stages.some(s => s.id === id) ? id : [])),
          environmentId: stage.environmentId === undefined ? undefined : environments.get(stage.environmentId),
          groupId: groupId(stage.groupId),
          steps: stage.steps.map(({ nodeId, ...step }) => {
            const target = nodeId === undefined ? undefined : ids.nodes.get(nodeId) ?? (doc.id === source.id && here.has(nodeId) ? nodeId : undefined)
            const { id, action, tool, ...rest } = step
            return { id: ids.steps.get(stage.id)!.get(id)!, action, ...(tool === undefined ? {} : { tool }), ...(target === undefined ? {} : { nodeId: target }), ...rest }
          }),
        }))
        const scoped = <T extends { id: string, scope: DesignScope }>(items: readonly T[], map: ReadonlyMap<string, string>) =>
          items.filter(item => map.has(item.id)).map(item => ({ ...item, id: map.get(item.id)!, scope: { ...item.scope, targetId: (ids.nodes.get(item.scope.targetId!) ?? ids.edges.get(item.scope.targetId!))! } }))
        const next = withDelivery({
          ...doc,
          nodes: [...doc.nodes, ...nodes],
          edges: [...doc.edges, ...source.edges.filter(e => ids.edges.has(e.id)).map(e => copyEdge(e, ids))],
          groups: [...doc.groups, ...copiedGroups(source, doc, ids)],
          contracts: usedContracts.length ? [...doc.contracts, ...usedContracts] : doc.contracts,
          design: {
            ...doc.design,
            components: [...doc.design.components, ...source.design.components.filter(c => ids.nodes.has(c.nodeId)).map(c => ({ ...c, nodeId: ids.nodes.get(c.nodeId)! }))],
            technologies: [...doc.design.technologies, ...scoped(source.design.technologies, ids.technologies)],
            patterns: [...doc.design.patterns, ...scoped(source.design.patterns, ids.patterns)],
            qualityRequirements: [...doc.design.qualityRequirements, ...scoped(source.design.qualityRequirements, ids.qualityRequirements)],
          },
        }, {
          ...(services.length ? { services: [...delivery.services, ...services] } : {}),
          ...(ids.connections.size
            ? { connections: [...delivery.connections, ...from.connections.filter(c => ids.connections.has(c.id)).map(c => ({ ...c, id: ids.connections.get(c.id)!, from: ids.services.get(c.from)!, to: ids.services.get(c.to)! }))] }
            : {}),
          ...(stages.length ? { stages: [...delivery.pipeline.stages, ...stages] } : {}),
        })
        const { dx, dy } = clearOf(page, piece, offset)
        const end = (e: ArrowEnd | undefined): ArrowEnd | undefined => {
          const id = e && (e.kind === 'shape' ? ids.annotations : e.kind === 'group' ? ids.groups : copied[e.kind]).get(e.id)
          return e && id !== undefined ? { kind: e.kind, id } : undefined
        }
        const pages = new Set(doc.pages.map(p => p.id))
        return pruneDangling(refitGroups(replacePage(next, page.id, current => ({
          ...withFrames(withPlaces(current, places.map(p => ({ ...p, id: copied[p.kind].get(p.id)!, x: p.x + dx, y: p.y + dy }))), piece.frames.flatMap((g) => {
            const id = ids.groups.get(g.groupId)
            return id === undefined ? [] : [{ ...g, groupId: id, x: clampCoordinate(g.x + dx), y: clampCoordinate(g.y + dy) }]
          })),
          annotations: [...current.annotations, ...annotations.map((a) => {
            const { linkPageId, groupId: group, ...rest } = a
            const copy: Annotation = {
              ...rest,
              id: ids.annotations.get(a.id)!,
              ...(a.points ? { points: a.points.map(p => ({ x: p.x + dx, y: p.y + dy })) } : { x: (a.x ?? 0) + dx, y: (a.y ?? 0) + dy }),
              ...(linkPageId !== undefined && doc.id === source.id && pages.has(linkPageId) ? { linkPageId } : {}),
              ...(groupId(group) === undefined ? {} : { groupId: groupId(group) }),
            }
            return a.shape === 'arrow' ? withArrowEnds(copy, copy.points ?? [], end(a.start), end(a.end)) : canonicalAnnotation(copy)
          })],
        }))))
      },
    },
  }
}

/** The offset, moved on while an item of the page lies exactly where the first copy would. */
function clearOf(page: Parameters<typeof placesOn>[0], piece: Piece, { dx, dy }: { dx: number, dy: number }): { dx: number, dy: number } {
  const corner = (item: { x?: number, y?: number, points?: ReadonlyArray<{ x: number, y: number }> }) => item.points?.[0] ?? { x: item.x ?? 0, y: item.y ?? 0 }
  const taken = new Set([...placesOn(page), ...page?.annotations ?? []].map(corner).map(c => `${c.x},${c.y}`))
  const first = corner(piece.places[0] ?? piece.annotations[0]!)
  let step = 0
  while (taken.has(`${Math.round(first.x + dx) + step},${Math.round(first.y + dy) + step}`)) step += 20
  return { dx: Math.round(dx) + step, dy: Math.round(dy) + step }
}

function copiedGroups(source: CascadeDocument, doc: CascadeDocument, ids: CopyIds): CascadeDocument['groups'] {
  const names = new Set(doc.groups.map(g => g.name))
  return source.groups.filter(g => ids.groups.has(g.id))
    .map(({ id, name, style }) => ({ id: ids.groups.get(id)!, name: copyName(name, names), ...(style ? { style } : {}) }))
}

/** Which contract of the project stands for each copied one: the same one, one with its name and content, or a new one. */
function matched(from: CascadeDocument['contracts'], to: CascadeDocument['contracts'], fresh: ReadonlyMap<string, string>, sameProject: boolean) {
  const content = ({ id: _id, ...contract }: CascadeDocument['contracts'][number]) => JSON.stringify(contract)
  const map = new Map(from.map((contract) => {
    const own = to.find(c => (sameProject && c.id === contract.id) || content(c) === content(contract))
    return [contract.id, own?.id ?? fresh.get(contract.id)!] as const
  }))
  const names = new Set(to.map(c => c.name))
  const added = from.filter(c => map.get(c.id) === fresh.get(c.id)).map(c => ({
    ...c,
    id: fresh.get(c.id)!,
    name: names.has(c.name) ? uniqueName(c.name, names).replace(/\s+/g, '') : c.name,
    fields: c.fields.map(f => (f.refContractId === undefined ? f : { ...f, refContractId: map.get(f.refContractId) ?? f.refContractId })),
  }))
  return { id: (id: string) => map.get(id) ?? id, added }
}

/** The contracts the copied components name, and the ones those name in turn. */
function usedBy(nodes: readonly Node[], contracts: CascadeDocument['contracts']): CascadeDocument['contracts'] {
  const text = JSON.stringify(nodes)
  const used = new Set(contracts.filter(c => text.includes(`"${c.id}"`)).map(c => c.id))
  // Grows while it is read: a contract found through a field brings its own fields.
  for (const id of used) {
    for (const { refContractId } of contracts.find(c => c.id === id)?.fields ?? []) if (refContractId) used.add(refContractId)
  }
  return contracts.filter(c => used.has(c.id))
}

/** Environments by id: the same one, or one of the same name in another project. */
function environmentsFor(source: CascadeDocument, doc: CascadeDocument): ReadonlyMap<string, string> {
  const own = doc.design.delivery.environments
  const match = (e: DeliveryEnvironment) => own.find(o => o.id === e.id && doc.id === source.id) ?? own.find(o => o.name.toLowerCase() === e.name.toLowerCase())
  return new Map(source.design.delivery.environments.flatMap((e) => {
    const found = match(e)
    return found ? [[e.id, found.id] as const] : []
  }))
}
