<script setup lang="ts">
import { provideEdgeLabelLayout } from '~/composables/useEdgeLabelLayout'
import { provideLineHops } from '~/composables/useLineHops'
import { CANVAS_PHONE_QUERY, TOOLS_IN_ROW_WIDTH } from '~/utils/canvasLayout'
import type { ArrowEnd } from '@cascade/model'
import {
  ConnectionMode, getViewportForBounds, MarkerType, MiniMap, VueFlow,
  type Connection, type ConnectEndEvent, type EdgeReconnectEndEvent, type EdgeReconnectEvent, type NodeMouseEvent, type NodeDragEvent, type SelectionChangeEvent, type VueFlowInstance,
} from '@xyflow/vue'
import '@xyflow/vue/style.css'
import { useElementSize, useEventListener, useMediaQuery } from '@vueuse/core'
import { useMotionPreference } from '~/composables/useMotionPreference'
import { computed, defineAsyncComponent, markRaw, nextTick, onScopeDispose, provide, shallowRef, useTemplateRef, watch } from 'vue'
import { Group } from '@lucide/vue'
import type { Command } from '~/studio/commands'
import { toast } from 'vue-sonner'
import { Button } from '~/components/ui/button'
import { shortcut } from '~/shell/shortcutCatalog'
import { claimKeys, formatKeys, isApplePlatform } from '~/composables/useShortcuts'
import type { useCanvasCards } from '~/composables/useCanvasCards'
import { EMPTY_SELECTION, useStudioContext, useStudioDocument, type StudioSelection } from '~/composables/useStudio'
import type { SelectionAction } from '~/studio/actionBar'
import { PALETTE_DRAG_TYPE, STEP_DRAG_TYPE, valueKind, holds, type ConnectResult } from '~/studio/canvasCards'
import { ANNOTATION_NODE_PREFIX, canvasIdsOf, cardId, cardsOf, endNodeId, endOf, GROUP_NODE_PREFIX, parseCardId, selectionOf, WHOLE_PAGE } from '~/studio/cardIds'
import { boxOfItem, deleteItems, dragCards, frameItems, groupItems, itemsInGroup, moveCards, moveGroup, moveTogether, nextFreePosition, placeOf, placesOn, showCard, spanOf, withPlaces, type Box, type CardRef } from '~/studio/cards'
import { addAnnotation, EDIT_ANNOTATION, isBox, moveAnnotations, moveArrowEnd, setAnnotationText, type ArrowSide, type DrawTool, type EditRequest, type NewAnnotation } from '~/studio/pageCommands'
import { GROUP_LABEL_SPACE, layoutOf, NODE_HEIGHT, NODE_WIDTH } from '~/studio/documentEdits'
import { connectedBox } from '~/studio/connectedBox'
import { revealOffset, type PaneInsets } from '~/studio/reveal'
import { undoBrowserScroll } from '~/studio/browserScroll'
import { routePoints, targetBox, type TargetBox } from '~/studio/arrowRouting'
import { useCatalog, useChoiceLabels } from '~/composables/useCatalog'
import type { ClosedCard } from '~/studio/folding'
import type { CanvasMotion } from '~/studio/canvasMotion'
import { SHIFTS, type Shifts } from '~/studio/shifts'
import { arrowBox, FOLD_GROUP, RENAME_GROUP, type CanvasAnnotations, type CanvasState, type FlowEdge, type FlowNode } from '~/studio/projection'
import type { PenShape } from '~/studio/penShapes'
import { penPath, penStroke } from '~/utils/penPath'
import ArchEdge from './ArchEdge.vue'
import ArchNode from './ArchNode.vue'
// The welcome shows only on an empty canvas, so its code loads on first use and stays out of
// the Design route's initial JavaScript.
const CanvasWelcome = defineAsyncComponent(() => import('./CanvasWelcome.vue'))
// The search opens on `/`, on a connection released on empty canvas, and to say what a box is.
const AddSearchPopover = lazyDialog('The search', () => import('./AddSearchPopover.vue'))
const CanvasMenu = lazyDialog('The menu', () => import('./CanvasMenu.vue'))
const CanvasNameField = defineAsyncComponent(() => import('./CanvasNameField.vue'))
// Shapes and notes, with their resize handles, and frames load when a page first shows one.
const GroupNode = defineAsyncComponent(() => import('./GroupNode.vue'))
const AnnotationNode = defineAsyncComponent(() => import('./AnnotationNode.vue'))
const DropBin = defineAsyncComponent(() => import('./DropBin.vue'))

/**
 * The editable canvas of a page: a projection of the document (see studio/projection.ts). A page
 * can hold components, cloud services, pipeline stages and drawings, all moved, joined, copied and
 * deleted the same way; what differs between the cards comes from `board` (see canvasCards.ts).
 * The flow keeps only transient state (sizes, selection, positions mid-drag); every change to the
 * design is a command applied through the studio's store, after which the projection is rebuilt
 * from the new document.
 */
const zoom = defineModel<number>('zoom', { default: 1 })
/** The drawing tool chosen, if any. It returns to Select after one drawing unless `keepTool` is on. */
const drawTool = defineModel<DrawTool | null>('drawTool', { default: null })
const props = withDefaults(defineProps<{
  board: ReturnType<typeof useCanvasCards>
  minimap?: boolean
  showIssues?: boolean
  panMode?: boolean
  /** Whether a drawing tool stays chosen, to draw several items. */
  keepTool?: boolean
  /** The width the canvas has once what is beside it stops moving. */
  settledWidth?: number
  /** What an open drawer covers of the canvas, in pixels from its edges. */
  covered?: { right?: number, bottom?: number }
  annotations?: CanvasAnnotations
}>(), { annotations: undefined })
const emit = defineEmits<{
  announce: [message: string]
  /** Requests on the selection; the page owns the panels and commands they open. */
  action: [action: SelectionAction, event?: MouseEvent]
  /** The eraser passed over these. */
  erase: [selection: StudioSelection]
  /** A change that would undo an earlier choice, to be made once the user agrees. */
  confirm: [request: { title: string, description: string, action: string, run: () => void }]
}>()

const studio = useStudioContext()
const doc = useStudioDocument()

/** The page shown; every placement and move acts on its layout. */
const pageId = computed(() => studio.pageId.value)
const board = computed(() => props.board.cards.value)
const nodeTypes = computed(() => ({
  arch: markRaw(ArchNode), archGroup: markRaw(GroupNode), annotation: markRaw(AnnotationNode),
  ...(board.value.folding?.ClosedGroupNode ? { closedGroup: board.value.folding.ClosedGroupNode } : {}),
}))
/** The cards that stand for closed groups, and by canvas id which of them holds each item inside. */
const closed = computed<readonly ClosedCard[]>(() => board.value.folding?.closedOn(doc.value, studio.page.value) ?? [])
const holders = computed(() => new Map(closed.value.flatMap(card => [...card.inside].map(id => [id, card] as const))))
/** The canvas ids of what is shown of some items: a closed group's card for the items inside it. */
const shownIds = (ids: readonly string[]) => [...new Set(ids.map(id => holders.value.get(id)?.id ?? id))]
/** The other way round: a closed card, among other items, stands for what is inside it. */
const withInside = (ids: readonly string[]) => (ids.length < 2 ? ids : ids.flatMap(id => [...closed.value.find(card => card.id === id)?.inside ?? [id]]))
const nameOf = (card: CardRef) => board.value.nameOf(doc.value, card)
const selectedCards = () => cardsOf(studio.selection.value)
const selectedItems = (): ArrowEnd[] => [...selectedCards(), ...(studio.selection.value.annotationIds ?? []).map(id => ({ kind: 'shape' as const, id }))]
const selectCard = (card: CardRef) => studio.select(selectionOf([cardId(card)]))
const cardElement = (id: string) => root.value?.querySelector<HTMLElement>(`.vue-flow__node[data-id="${CSS.escape(id)}"]`)
const editAnnotation = shallowRef<EditRequest | null>(null)
provide(EDIT_ANNOTATION, editAnnotation)
provideEdgeLabelLayout()
provideLineHops()
const renameGroupId = shallowRef<string | null>(null)
provide(RENAME_GROUP, renameGroupId)
/** Opens a group's name for editing on its frame. */
function requestGroupRename(groupId: string): void {
  renameGroupId.value = groupId
}
/** Opens a drawing's text for editing in place. */
function editText(annotationId: string): void {
  keepTyped()
  const page = studio.pageId.value
  if (page) editAnnotation.value = { id: annotationId, pageId: page, typed: '' }
}
/** Ends a request the drawing has not taken yet, and keeps what was typed for it. */
function keepTyped(): void {
  const request = editAnnotation.value
  editAnnotation.value = null
  const drawing = request && doc.value.pages.find(p => p.id === request.pageId)?.annotations.find(a => a.id === request.id)
  if (!drawing) return
  if (request.typed.trim()) studio.execute(setAnnotationText(request.pageId, request.id, request.typed.slice(0, 1000)))
  // Text with no words would be an invisible item.
  else if (drawing.shape === 'text' && !drawing.text && studio.execute(deleteItems({ annotationIds: [request.id] }, request.pageId))) studio.select(EMPTY_SELECTION)
}
watch(() => studio.pageId.value, keepTyped)
// A drawing's text and the search open a moment after they are asked for, longer the first time, when
// their code loads. What is typed meanwhile belongs to them and must not run shortcuts.
onScopeDispose(claimKeys((event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return false
  if (search.value) {
    if (event.key === 'Backspace') searchTyped.value = searchTyped.value.slice(0, -1)
    else if (event.key === 'Escape') closeSearch()
    else if (event.key.length === 1) searchTyped.value += event.key
    else return event.key === 'Enter'
    return true
  }
  const request = editAnnotation.value
  if (!request) return false
  if (!studio.page.value?.annotations.some(a => a.id === request.id)) {
    editAnnotation.value = null
    return false
  }
  if (event.key === 'Escape') {
    keepTyped()
    void nextTick(() => cardElement(request.id)?.focus())
    return true
  }
  if (event.key === 'Backspace') request.typed = request.typed.slice(0, -1)
  else if (event.key === 'Enter') request.typed += '\n'
  else if (event.key.length === 1) request.typed += event.key
  else return false
  return true
}))
// The code of drawings loads with the first tool, so a drawing shows as soon as it is made.
watch(() => drawTool.value, tool => tool && void import('./AnnotationNode.vue'))
const edgeTypes = { arch: markRaw(ArchEdge) }

const flowNodes = shallowRef<FlowNode[]>([])
const flowEdges = shallowRef<FlowEdge[]>([])
/** Held during a drag, ⌘/Ctrl moves freely, without the grid, and Alt leaves a copy behind. */
const freeDrag = shallowRef(false)
const altHeld = shallowRef(false)
const guides = shallowRef<{ x?: number, y?: number }>({})

const FREE_KEY = isApplePlatform() ? 'Meta' : 'Control'
useEventListener(globalThis.window, 'keydown', (event) => {
  if (event.key === FREE_KEY) {
    freeDrag.value = true
    guides.value = {}
  }
  if (event.key === 'Alt') altHeld.value = true
})
useEventListener(globalThis.window, 'keyup', (event) => {
  if (event.key === FREE_KEY) freeDrag.value = false
  if (event.key === 'Alt') altHeld.value = false
})
useEventListener(globalThis.window, 'blur', () => {
  freeDrag.value = false
  altHeld.value = false
  guides.value = {}
})
let flow: VueFlowInstance | null = null
let reconnecting = false

const canvasState = <T extends CanvasState & { id: string }>(items: readonly T[]) => new Map(items.map(i => [i.id, i as CanvasState]))

// Described components show their chosen technology on the card, by its catalog label.
const choiceLabels = useChoiceLabels()
// Cloud services take their names, icons and colors from the catalog.
const { catalog } = useCatalog()

/** Lies over the canvas and moves with its view; what disappears into a closed card is animated there. */
const foldLayer = useTemplateRef<HTMLElement>('foldLayer')
let drawn: { pageId?: string, closed: readonly ClosedCard[] } = { closed: [] }
/** Lines to what is still on its way when a group opens or closes; they are shown when it has landed. */
let arriving: ReadonlySet<string> = new Set()
// Animations that run in script are out of reach of the CSS motion tokens.
const motion = useMotionPreference()
const shifts = shallowRef<Shifts>(new Map())
provide(SHIFTS, shifts)
/** How edits are shown to happen. The code loads when the canvas is first touched; until then, and with reduced motion, they show their result at once. */
let play: CanvasMotion | undefined
const inMotion = () => (motion.reduced.value ? undefined : play)

function rebuild(): void {
  const next = closed.value
  const folding = board.value.folding
  const folds = drawn.pageId === pageId.value && (next.length !== drawn.closed.length || next.some((card, i) => card.id !== drawn.closed[i]!.id))
  const shot = folds && folding && root.value && !motion.reduced.value ? folding.takeShot(root.value, flowNodes.value, flowEdges.value, drawn.closed, next) : undefined
  if (folds && beforeFold && studio.travelledTo.value === doc.value) {
    const id = `${GROUP_NODE_PREFIX}${beforeFold.groupId}`
    const isIn = (cards: readonly ClosedCard[]) => cards.some(card => card.id === id)
    if (isIn(next) !== isIn(drawn.closed)) void nextTick(viewBeforeFold)
  }
  const turned = drawn.pageId !== undefined && drawn.pageId !== pageId.value
  const samePage = drawn.pageId === pageId.value
  drawn = { pageId: pageId.value, closed: next }
  const projected = board.value.project({
    doc: doc.value,
    pageId: pageId.value,
    issues: props.showIssues ? studio.validation.report.value?.issues ?? [] : [],
    validated: props.showIssues && studio.validation.validated.value === doc.value,
    choiceLabels: choiceLabels.value,
    catalog: catalog.value,
    annotations: props.annotations,
    editable: studio.editable.value,
    previousNodes: canvasState(flowNodes.value),
    previousEdges: canvasState(flowEdges.value),
  })
  const moves = inMotion()
  const show = samePage && !folds ? moves?.change(flowNodes.value, projected.nodes, flowEdges.value, projected.edges) : turned ? moves?.page : undefined
  play?.forget()
  if (show) void nextTick(show)
  flowNodes.value = projected.nodes
  if (shot) arriving = folding!.arrivingLines(shot, projected.edges, next)
  flowEdges.value = projected.edges.map(edge => ({ ...edge, hidden: arriving.has(edge.id), markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 } }))
  applySelection()
  if (shot) {
    const lines = arriving
    void nextTick(() => {
      const settle = () => {
        arriving = new Set()
        flowEdges.value = flowEdges.value.map(edge => (edge.hidden ? { ...edge, hidden: false } : edge))
        // The flow measured the connection points of the new cards while they were small.
        flow?.updateNodeInternals(flowNodes.value.map(n => n.id))
      }
      if (!root.value || !foldLayer.value) return settle()
      folding!.playFold(root.value, foldLayer.value, shot, flowNodes.value, lines, next, settle)
    })
  }
}

/** Mirrors the studio's selection onto the flow's `selected` flags. */
function applySelection(): void {
  const chosen = canvasIdsOf(studio.selection.value)
  const nodes = new Set(shownIds(chosen.nodes))
  const edges = new Set(chosen.lines)
  if (flowNodes.value.some(n => !!n.selected !== nodes.has(n.id))) {
    flowNodes.value = flowNodes.value.map(n => (!!n.selected === nodes.has(n.id) ? n : { ...n, selected: nodes.has(n.id) }))
  }
  if (flowEdges.value.some(e => !!e.selected !== edges.has(e.id))) {
    flowEdges.value = flowEdges.value.map(e => (!!e.selected === edges.has(e.id) ? e : { ...e, selected: edges.has(e.id) }))
  }
}

watch([doc, pageId, studio.editable, () => props.showIssues, () => props.annotations, choiceLabels, board], rebuild, { immediate: true })

// A rebuild replaces every node object, and a press already in progress on a replaced node is lost:
// its click never selects. Validation results arrive from the worker at any moment after an edit,
// so one that lands while a pointer is down on the canvas is drawn once the pointer is released
// (see the press listeners below).
let pointerPressed = false
let rebuildOnRelease = false
watch(studio.validation.report, () => {
  if (pointerPressed) rebuildOnRelease = true
  else rebuild()
})
watch(studio.selection, applySelection)

const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every(id => b.includes(id))

function onSelectionChange({ nodes, edges }: SelectionChangeEvent): void {
  const next = selectionOf(withInside(nodes.map(n => n.id)), edges.map(e => e.id))
  const shown = canvasIdsOf(studio.selection.value)
  const chosen = canvasIdsOf(next)
  if (chosen.nodes.length < 2) groupHint.value = false
  if (sameList(shownIds(chosen.nodes), shownIds(shown.nodes)) && sameList(chosen.lines, shown.lines)) return
  studio.select(chosen.nodes.length + chosen.lines.length > 0 ? next : EMPTY_SELECTION)
}

/** While a selection box is drawn, the items it catches say so. */
const sweeping = shallowRef(false)
function onSelectionEnd(): void {
  sweeping.value = false
  showGroupHint()
}

/** Double-click on a connection selects it and opens its popover; a draft opens at its purpose. */
async function onEdgeDoubleClick({ edge }: { edge: { id: string } }): Promise<void> {
  if (props.panMode) return
  studio.select(selectionOf([], [edge.id]))
  await nextTick()
  const anchor = root.value?.querySelector<HTMLElement>('[data-edit-connection]')
  if (anchor) studio.connectionEditor.value = { edgeId: edge.id, anchor, focusIntent: true }
}

/**
 * The card whose name is being edited on it, and where its name sits in the pane.
 * Below half zoom the card text is too small to edit in place, so `startRename` refuses and the
 * caller uses the inspector's Name field instead.
 */
const renaming = shallowRef<{ card: CardRef, name: string, box: { x: number, y: number, width: number, height: number } } | null>(null)

function startRename(card: CardRef): boolean {
  if (!studio.editable.value || !flow || flow.getViewport().zoom < 0.5) return false
  const name = nameOf(card)
  const label = cardElement(cardId(card))?.querySelector<HTMLElement>('[data-node-name]')
  const pane = root.value?.getBoundingClientRect()
  if (name === undefined || !label || !pane) return false
  const rect = label.getBoundingClientRect()
  const bounds = label.closest<HTMLElement>('.arch-node')!.getBoundingClientRect()
  renaming.value = {
    card,
    name,
    box: { x: rect.left - pane.left - 8, y: rect.top - pane.top - 4, width: bounds.right - rect.left, height: rect.height + 8 },
  }
  return true
}

function onRename(name: string): void {
  const edit = renaming.value
  if (!edit) return
  if (studio.execute(board.value.rename(edit.card, name))) emit('announce', name ? `Renamed to ${name}.` : 'The name is back to its default.')
}

async function endRename(): Promise<void> {
  const card = renaming.value?.card
  renaming.value = null
  await nextTick()
  if (card) cardElement(cardId(card))?.focus()
}

function onNodeDoubleClick({ node }: NodeMouseEvent): void {
  if (isClosed(node.id)) {
    void fold(node.id.slice(GROUP_NODE_PREFIX.length), false)
    return
  }
  const card = parseCardId(node.id)
  if (!studio.editable.value || !card) return
  selectCard(card)
  emit('action', 'rename')
}

/**
 * While cards or shapes are dragged, the arrows attached to them follow live: each is routed
 * against a copy of the page with the dragged items at their current positions, and only its flow
 * node changes. The document itself changes once, when the drag ends (and routes the same way).
 */
function followAttachedArrows(nodes: readonly FlowNode[]): void {
  const page = studio.page.value
  if (!flow || !page) return
  const moving = new Map(nodes.map(n => [n.id, n.position]))
  const livePage = {
    ...withPlaces(page, placesOn(page).flatMap((place) => {
      const at = moving.get(cardId(place))
      return at ? [{ ...place, ...at }] : []
    })),
    annotations: page.annotations.map((a) => {
      const at = moving.get(`${ANNOTATION_NODE_PREFIX}${a.id}`)
      return at && !a.points ? { ...a, x: Math.round(at.x), y: Math.round(at.y) } : a
    }),
  }
  const cards = closed.value.map(card => ({ ...card, box: { ...card.box, ...moving.get(card.id) } }))
  if (nodes.some(n => n.id.startsWith(GROUP_NODE_PREFIX))) {
    livePage.layout = { ...livePage.layout, groups: page.layout.groups.map(g => (g.collapsed ? g : { ...g, ...moving.get(`${GROUP_NODE_PREFIX}${g.groupId}`) })) }
  }
  const isMoving = (end: ArrowEnd | undefined) => !!end && shownIds([endNodeId(end)]).some(id => moving.has(id))
  const boxAt = (end: ArrowEnd | undefined) => (cards.length > 0 ? board.value.folding!.endBox(livePage, cards, end) : end && targetBox(livePage, end))
  for (const arrow of page.annotations) {
    if (arrow.shape !== 'arrow' || moving.has(`${ANNOTATION_NODE_PREFIX}${arrow.id}`)) continue
    if (!isMoving(arrow.start) && !isMoving(arrow.end)) continue
    const points = routePoints(arrow.points ?? [], boxAt(arrow.start), boxAt(arrow.end))
    const box = arrowBox(points)
    const id = `${ANNOTATION_NODE_PREFIX}${arrow.id}`
    const current = flow.getNode(id)
    if (!current) continue
    flow.updateNode(id, { position: { x: box.x, y: box.y }, data: { ...current.data, points: points.map(p => ({ x: p.x - box.x, y: p.y - box.y })) } })
  }
}

/**
 * A dragged group frame carries its members: their flow nodes move by the frame's offset while
 * dragging, and moveGroup commits the same offset on release. Returns the members' live nodes.
 */
function followGroupMembers(nodes: readonly FlowNode[]): FlowNode[] {
  const page = studio.page.value
  if (!flow || !page) return []
  const carried: FlowNode[] = []
  for (const frame of nodes.filter(n => n.id.startsWith(GROUP_NODE_PREFIX) && !isClosed(n.id))) {
    const groupId = frame.id.slice(GROUP_NODE_PREFIX.length)
    const bounds = page.layout.groups.find(g => g.groupId === groupId)
    if (!bounds) continue
    const dx = frame.position.x - bounds.x
    const dy = frame.position.y - bounds.y
    for (const { id, x, y } of memberPlaces(groupId)) {
      const position = { x: x + dx, y: y + dy }
      flow.updateNode(id, { position })
      const node = flow.getNode(id)
      if (node) carried.push({ ...node, position } as FlowNode)
    }
  }
  return carried
}

/** The canvas nodes of a group's members on this page, at their places in the document. */
function memberPlaces(groupId: string): Array<{ id: string, x: number, y: number }> {
  return itemsInGroup(doc.value, studio.page.value, groupId).flatMap((item) => {
    const at = areaOf(item)
    return at ? [{ id: endNodeId(item), x: at.x, y: at.y }] : []
  })
}

/**
 * Groups that move as a whole, frame included, although their frame is not being dragged: every
 * member on this page is, together with something outside the group, as after a select-all. The
 * offset is that of the members from their place in the document. When a drag holds nothing but
 * members of one group, all of them or some, they move within the frame, which stays where it is.
 */
function carriedGroups(nodes: readonly FlowNode[]): Array<{ groupId: string, dx: number, dy: number }> {
  const page = studio.page.value
  if (!page) return []
  const dragged = new Map(nodes.map(n => [n.id, n]))
  // An attached arrow goes where its ends go, so it does not count as something of its own.
  const attached = new Set(page.annotations.filter(a => a.start || a.end).map(a => endNodeId({ kind: 'shape', id: a.id })))
  const items = nodes.filter(n => !attached.has(n.id))
  const result: Array<{ groupId: string, dx: number, dy: number }> = []
  for (const bounds of page.layout.groups) {
    if (bounds.collapsed || dragged.has(`${GROUP_NODE_PREFIX}${bounds.groupId}`)) continue
    const placed = memberPlaces(bounds.groupId)
    if (placed.length === 0 || !placed.every(p => dragged.has(p.id))) continue
    const members = new Set(placed.map(p => p.id))
    if (items.every(n => members.has(n.id))) continue
    const first = placed[0]!
    const node = dragged.get(first.id)!
    result.push({ groupId: bounds.groupId, dx: Math.round(node.position.x - first.x), dy: Math.round(node.position.y - first.y) })
  }
  return result
}

/** The items being dragged, to show where they were while a copy is dragged. */
const dragged = shallowRef<readonly string[]>([])

/** Room taken by the controls along the bottom. */
const controlsHeight = computed(() => (paneWidth.value >= TOOLS_IN_ROW_WIDTH ? 72 : 136))
/** The bin that shows while something is dragged: whether the pointer is over it, and how much just went into it. */
const bin = shallowRef<{ near: boolean, removed?: number } | null>(null)
const binPlace = () => ({ x: paneWidth.value / 2, y: paneHeight.value - controlsHeight.value - 72 })
const BIN_REACH = 38
/** Whether the pointer has been away from the bin since the drag began, so an item that lies under it can be moved. */
let binArmed = false
let binTimer: ReturnType<typeof setTimeout> | undefined
onScopeDispose(() => clearTimeout(binTimer))

/**
 * The dragged nodes at one offset, that of the one held. The flow snaps each of them to the grid on
 * its own, which would change the distances between them.
 */
function asOne(held: NodeDragEvent['node'], nodes: NodeDragEvent['nodes']): NodeDragEvent['nodes'] {
  const from = originOf(held.id)
  if (!from || nodes.length < 2) return nodes
  const [dx, dy] = [held.position.x - from.x, held.position.y - from.y]
  return nodes.map((node) => {
    const origin = node.id === held.id ? undefined : originOf(node.id)
    return origin ? { ...node, position: { x: origin.x + dx, y: origin.y + dy } } : node
  })
}

function onNodeDrag({ event, node, nodes: snappedApart }: NodeDragEvent): void {
  const page = studio.page.value
  if (!flow || !page) return
  const nodes = asOne(node, snappedApart)
  if (nodes !== snappedApart) for (const { id, position } of nodes) if (id !== node.id) flow.updateNode(id, { position })
  dragged.value = nodes.map(n => n.id)
  const pointer = eventPoint(event as MouseEvent | TouchEvent)
  if (pointer) {
    const at = panePoint(pointer)
    const place = binPlace()
    const over = Math.hypot(at.x - place.x, at.y - place.y) <= BIN_REACH
    binArmed ||= !over
    const near = over && binArmed && !altHeld.value
    clearTimeout(binTimer)
    if (altHeld.value) bin.value = null
    else if (bin.value?.near !== near || bin.value.removed) bin.value = { near }
    markDropCard(near || altHeld.value ? undefined : play?.frameUnder(doc.value, page, node))
    const attached = new Set(page.annotations.flatMap(a => [a.start, a.end].flatMap(end => (end ? [endNodeId(end)] : []))))
    if (!nodes.some(n => n.id.startsWith(GROUP_NODE_PREFIX))) inMotion()?.drag(node.id, nodes, at, { x: pointer.clientX, y: pointer.clientY }, id => attached.has(id))
  }
  if (!altHeld.value) {
    for (const { groupId, dx, dy } of carriedGroups(nodes as FlowNode[])) {
      const bounds = page.layout.groups.find(g => g.groupId === groupId)!
      flow.updateNode(`${GROUP_NODE_PREFIX}${groupId}`, { position: { x: bounds.x + dx, y: bounds.y + dy } })
    }
    const carried = followGroupMembers(nodes as FlowNode[])
    followAttachedArrows([...(nodes as FlowNode[]), ...carried])
  }
  const end = endOf(node.id)
  if (freeDrag.value || !end || !boxOfItem(page, end)) return
  const moving = new Set(nodes.map(item => item.id))
  const viewport = flow.getViewport()
  const tolerance = 6 / viewport.zoom
  let snapX: number | undefined
  let snapY: number | undefined
  for (const other of pageItems()) {
    const box = moving.has(endNodeId(other)) ? undefined : boxOfItem(page, other)
    if (!box) continue
    if (Math.abs(node.position.x - box.x) <= tolerance) snapX ??= box.x
    if (Math.abs(node.position.y - box.y) <= tolerance) snapY ??= box.y
    if (snapX !== undefined && snapY !== undefined) break
  }
  guides.value = {
    x: snapX === undefined ? undefined : snapX * viewport.zoom + viewport.x,
    y: snapY === undefined ? undefined : snapY * viewport.zoom + viewport.y,
  }
}

/** Every card and drawing the page shows; what is inside a closed group is not in view. */
function pageItems(): ArrowEnd[] {
  const page = studio.page.value
  return [...placesOn(page).map(({ kind, id }) => ({ kind, id })), ...(page?.annotations ?? []).map(a => ({ kind: 'shape' as const, id: a.id }))].filter(item => !holders.value.has(endNodeId(item)))
}

/** The furthest the canvas zooms out. */
const MIN_ZOOM = 0.1

/** The area an item covers, lines included. */
function areaOf(item: ArrowEnd): Box | undefined {
  const points = item.kind === 'shape' ? studio.page.value?.annotations.find(a => a.id === item.id)?.points : undefined
  return points?.length ? arrowBox(points) : boxOfItem(studio.page.value, item)
}

/** The area everything on the page covers, group frames and closed groups' cards included. */
const contentBox = () => spanOf([
  ...pageItems().flatMap(item => areaOf(item) ?? []),
  ...(studio.page.value?.layout.collapsed ? [] : studio.page.value?.layout.groups ?? []).filter(g => !g.collapsed),
  ...closed.value.map(card => card.box),
])

/** Where a node sits in the document, to turn a drag into an offset. */
function originOf(nodeId: string): { x: number, y: number } | undefined {
  const card = closed.value.find(c => c.id === nodeId)
  if (card) return card.box
  if (nodeId.startsWith(GROUP_NODE_PREFIX)) return studio.page.value?.layout.groups.find(g => `${GROUP_NODE_PREFIX}${g.groupId}` === nodeId)
  const end = endOf(nodeId)
  return end && areaOf(end)
}

/** Where the dragged items were, in pane pixels. */
const leftBehind = computed(() => {
  if (dragged.value.length === 0) return []
  return dragged.value.flatMap((id) => {
    const end = endOf(id)
    const box = end ? boxOfItem(studio.page.value, end) : closed.value.find(card => card.id === id)?.box
    if (!box) return []
    const a = toPane(box)
    return [{ id, style: { left: `${a.x}px`, top: `${a.y}px`, width: `${box.width * viewport.value.zoom}px`, height: `${box.height * viewport.value.zoom}px` } }]
  })
})

/** Ends a drag made with Alt held: the items go back, and copies of them lie where they were dropped. */
async function dropCopies(nodes: ReadonlyArray<{ id: string, position: { x: number, y: number } }>): Promise<void> {
  const page = pageId.value
  const origin = nodes[0] && originOf(nodes[0].id)
  if (!page || !origin) return
  const offset = { dx: Math.round(nodes[0]!.position.x - origin.x), dy: Math.round(nodes[0]!.position.y - origin.y) }
  const selection = selectionOf(withInside(nodes.map(n => n.id)))
  const source = doc.value
  rebuild()
  try {
    const { copyItems, pasteItems } = await import('~/studio/clipboard')
    const piece = copyItems(source, selection, page)
    if (!piece) return
    const pasted = pasteItems(piece, page, offset, 'Duplicate')
    if (!studio.execute(pasted.command)) return
    studio.select(pasted.selection)
    emit('announce', 'Duplicated.')
  }
  catch {
    toast.error('The copy could not be made. Check your connection and try again.')
  }
}

/**
 * Ends a drag: cards move (joining or leaving groups by where they land) and drawings move
 * by the same offset, all in one undo step.
 */
function onDragStop({ node, nodes: snappedApart }: NodeDragEvent): void {
  const nodes = asOne(node, snappedApart)
  guides.value = {}
  dragged.value = []
  markDropCard()
  play?.drop()
  const dropped = bin.value?.near
  bin.value = null
  binArmed = false
  const page = pageId.value
  if (!page) return
  if (dropped) {
    throwAway(nodes.map(n => n.id))
    return
  }
  if (altHeld.value) {
    void dropCopies(nodes)
    return
  }
  // Members of a dragged group move with it (moveGroup), not on their own as well; so do the
  // members of a group that moved whole without its frame being dragged.
  const frames = nodes.filter(n => n.id.startsWith(GROUP_NODE_PREFIX)).map(n => ({ node: n, groupId: n.id.slice(GROUP_NODE_PREFIX.length) }))
  const wholeGroups = carriedGroups(nodes as FlowNode[])
  const carried = [...frames, ...wholeGroups].flatMap(({ groupId }) => itemsInGroup(doc.value, studio.page.value, groupId))
  const carriedIds = new Set(carried.map(endNodeId))
  const moved = nodes.flatMap((n) => {
    const card = carriedIds.has(n.id) ? undefined : parseCardId(n.id)
    return card ? [{ ...card, x: n.position.x, y: n.position.y }] : []
  })
  const shifted = nodes.filter(n => n.id.startsWith(ANNOTATION_NODE_PREFIX) && !carriedIds.has(n.id)).flatMap((n) => {
    const origin = originOf(n.id)
    return origin ? [{ id: n.id.slice(ANNOTATION_NODE_PREFIX.length), dx: Math.round(n.position.x - origin.x), dy: Math.round(n.position.y - origin.y) }] : []
  })
  const commands: Command[] = []
  for (const { node: frame, groupId } of frames) {
    const bounds = originOf(frame.id)
    if (bounds) commands.push(moveGroup(groupId, Math.round(frame.position.x - bounds.x), Math.round(frame.position.y - bounds.y), page))
  }
  for (const { groupId, dx, dy } of wholeGroups) commands.push(moveGroup(groupId, dx, dy, page))
  const items: Command[] = moved.length + shifted.length > 0 ? [dragCards(moved, page, shifted)] : []
  // Arrows attached to anything that moved travel with it rather than being offset a second time.
  if (shifted.length > 0) items.push(moveAnnotations(page, shifted, [...moved, ...carried, ...[...frames, ...wholeGroups].map(({ groupId }) => ({ kind: 'group' as const, id: groupId }))]))
  if (items.length > 0) commands.push(moveTogether(items))
  const before = doc.value
  runTogether(`Move ${nodes.length} items`, commands)
  // An arrow that keeps its hold changes nothing, so its node has to be put back.
  if (doc.value === before) rebuild()
}

/** Ends a drag over the bin: what was dragged is deleted, or goes back if the user is asked first. */
function throwAway(ids: readonly string[]): void {
  const before = doc.value
  inMotion()?.into(toFlow(binPlace()))
  emit('erase', selectionOf(withInside(ids)))
  if (doc.value === before) {
    rebuild()
    return
  }
  bin.value = { near: false, removed: play?.lost(before, doc.value) }
  binTimer = setTimeout(() => {
    bin.value = null
  }, 1400)
}

/** Several commands as one undo step. */
function runTogether(label: string, commands: readonly Command[], coalesceKey?: string): boolean {
  if (commands.length === 0) return false
  if (commands.length === 1) return studio.execute({ ...commands[0]!, ...(coalesceKey ? { coalesceKey } : {}) })
  return studio.execute({ label, ...(coalesceKey ? { coalesceKey } : {}), apply: d => commands.reduce((current, command) => command.apply(current), d) })
}

// Any two items can be joined, so while an arrow is drawn every handle takes it. The flow also asks
// this about every line it is given, which the document has already checked.
const isValidConnection = () => studio.editable.value

/** An arrow being drawn from a card's handle: where it started, and the pointer in pane pixels. */
const link = shallowRef<{ from?: ArrowEnd, point?: { x: number, y: number } } | null>(null)

let dragging = false
// Releasing a cancelled drag over another element produces a click on their common ancestor, which
// the flow treats as a pane click and clears the selection; that one click is swallowed.
let swallowClick = false
// Set by Escape during a drag. The flow keeps its pointer listeners until the pointer is released
// or next moves, and may still report a connection; every drag callback ignores it until the drag ends.
let cancelled = false

function onConnectStart({ nodeId }: { nodeId: string | null }): void {
  if (reconnecting || !nodeId || !studio.editable.value) return
  dragging = true
  cancelled = false
  link.value = { from: endOf(nodeId) }
}

function onConnect(connection: Connection): void {
  if (cancelled) return
  join(endOf(connection.source), endOf(connection.target))
}

/** Draws an arrow between two items; what it means follows from what they are. */
function join(from: ArrowEnd | undefined, to: ArrowEnd | undefined): boolean {
  const page = studio.page.value
  return !!from && !!to && !!page && apply(board.value.connect(doc.value, page, from, to))
}

/** Applies the outcome of joining two items. Every change is one undoable command, and each outcome is announced. */
function apply(outcome: ConnectResult): boolean {
  if (!studio.editable.value) return false
  switch (outcome.action) {
    case 'none':
      return false
    case 'refuse':
      toast.error(outcome.reason)
      emit('announce', outcome.reason)
      return false
    case 'select':
      studio.select(outcome.selection)
      toast(outcome.message)
      emit('announce', outcome.message)
      return true
    case 'connect': {
      const run = () => {
        if (!studio.execute(outcome.command)) return false
        studio.select(outcome.selection)
        if (outcome.notify) toast(outcome.message)
        emit('announce', outcome.message)
        return true
      }
      if (!outcome.confirm) return run()
      emit('confirm', { ...outcome.confirm, run })
      return true
    }
  }
}

/**
 * Finishes an arrow dropped on an item. The flow itself joins two cards only when the pointer is
 * released over a handle; a drop on the rest of a card, or on a shape, is resolved here from what
 * lies under the pointer.
 */
function onConnectEnd({ event, connectionState }: ConnectEndEvent): void {
  // A reconnect ends in onReconnectEnd, which the flow calls after this.
  if (reconnecting) return
  const wasCancelled = cancelled
  dragging = false
  cancelled = false
  link.value = null
  const from = endOf(connectionState.fromNode?.id)
  if (wasCancelled || connectionState.isValid === true || !from) return
  const point = eventPoint(event)
  const to = endOf(connectionState.toNode?.id) ?? (point && targetAt(toFlow(panePoint(point)), from)?.end)
  if (to) join(from, to)
  // Released on empty canvas: the search opens there to create and connect.
  else if (point && studio.editable.value) openSearch(point, from)
}

const eventPoint = (event: ConnectEndEvent['event']) => ('changedTouches' in event ? event.changedTouches[0] : event)

/** Escape: ends what is in progress, keeping the selection. Returns whether there was anything to end. */
function cancelPending(): boolean {
  if (dragging) {
    cancelled = true
    dragging = false
    swallowClick = true
    // The click, if any, follows the release in the same task; a release whose click lands
    // outside the canvas must not leave the next click inside it swallowed.
    globalThis.window.addEventListener('pointerup', () => setTimeout(() => {
      swallowClick = false
    }), { capture: true, once: true })
    link.value = null
    flow?.cancelConnection()
    emit('announce', 'Connection cancelled.')
    return true
  }
  if (armed.value) {
    armed.value = null
    emit('announce', 'Placement cancelled.')
    return true
  }
  if (drawing.value || endDrag.value || erased.size > 0) {
    drawing.value = null
    clearErased()
    if (endDrag.value) {
      endDrag.value = null
      rebuild()
    }
    return true
  }
  if (drawTool.value) {
    drawTool.value = null
    emit('announce', 'Back to Select.')
    return true
  }
  return false
}

/**
 * Placement armed by a choice from the Add list: a ghost card follows the pointer over the canvas,
 * and the next primary click places the item there. The click is taken in the capture phase, before
 * the flow sees it, so it neither starts a selection box nor selects what is under it; the click
 * event that follows is swallowed for the same reason.
 */
const armed = shallowRef<string | null>(null)

/** The tool in use, for the pointer it shows over the canvas: a drawing tool's name, `place`, `pan` or `select`. */
const canvasTool = computed(() => drawTool.value ?? (armed.value ? 'place' : props.panMode ? 'pan' : 'select'))
/** The pointer over the pane, in pane pixels, while placement is armed. */
const ghost = shallowRef<{ x: number, y: number } | null>(null)

/** Whether a palette value can be added now, once the code for its kind of card has loaded. */
async function usable(value: string): Promise<boolean> {
  const kind = valueKind(value)
  if (kind !== 'component' && !(await props.board.need(kind))) {
    toast.error('That could not be loaded. Check your connection and try again.')
    return false
  }
  return board.value.accepts(value)
}

async function arm(value: string): Promise<void> {
  if (!(await usable(value))) return
  armed.value = value
  emit('announce', `Placing ${board.value.addLabel(value)}. Click where it goes, or press Enter to place it in the centre of the view. Escape cancels.`)
}

const snapped = (value: number) => Math.round(value / 10) * 10

/** A free place for a new card centred on a point of the window, on the 10 px grid. */
function freePlaceAt(clientX: number, clientY: number): { x: number, y: number } {
  const point = flow!.screenToFlowPosition({ x: clientX, y: clientY })
  return nextFreePosition(doc.value, { x: snapped(point.x - NODE_WIDTH / 2), y: snapped(point.y - NODE_HEIGHT / 2) }, undefined, pageId.value)
}

/** Places the armed item centred on a pane point, clear of other cards. */
function placeAt(clientX: number, clientY: number): void {
  const value = armed.value
  if (!value || !flow) return
  if (!props.keepTool) armed.value = null
  ghost.value = null
  const card = cardAt(clientX, clientY)
  if (card && addToCard(value, card)) return
  void add(value, freePlaceAt(clientX, clientY))
}

/** The card at a point of the window, seen through nothing that covers it. */
const cardAt = (clientX: number, clientY: number) =>
  parseCardId(globalThis.document.elementFromPoint(clientX, clientY)?.closest('.vue-flow__node')?.getAttribute('data-id'))

/** Adds a palette value to a card that takes it, and selects the card. False when it makes a card of its own. */
function addToCard(value: string, card: CardRef): boolean {
  const into = board.value.addTo(value, card, doc.value)
  if (!into) return false
  if (studio.execute(into.command)) {
    selectCard(card)
    emit('announce', into.message)
  }
  return true
}

/**
 * Moves the focus to a card that was just added. Adding can take a moment, so whoever has already
 * opened the next search, or a field, keeps the focus there with what they are typing.
 */
function focusCard(card: CardRef | undefined): void {
  if (!card || search.value || globalThis.document.activeElement?.matches('input, textarea')) return
  cardElement(cardId(card))?.focus()
}

/** Keyboard path: places the armed item in the visible area and focuses its card. */
async function placeArmed(): Promise<void> {
  const value = armed.value
  if (!value) return
  armed.value = null
  ghost.value = null
  if (!(await add(value))) return
  await nextTick()
  focusCard(selectedCards()[0])
}

/**
 * The search, open at a pane point. `source` makes it the create-and-connect search for a
 * connection released there, and `boxes` the question what those boxes are. Focus returns to what
 * had it when the search closes without a choice; a choice selects the item instead. Opened by its
 * key while one card is selected, it also adds to that card (`into`) what the card can take.
 */
const search = shallowRef<{ x: number, y: number, clientX: number, clientY: number, source?: ArrowEnd, into?: CardRef, boxes?: readonly string[], opener: Element | null } | null>(null)
/** What was typed before the search could take it. */
const searchTyped = ref('')
/** The last pointer position over the canvas, so `/` can open the search under the pointer. */
let lastPointer: { clientX: number, clientY: number } | null = null

/** The selected boxes, when nothing else is selected: `/` asks what they are. */
const selectedBoxes = computed(() => {
  const { annotationIds = [], ...rest } = studio.selection.value
  if (annotationIds.length === 0 || canvasIdsOf(rest).nodes.length + canvasIdsOf(rest).lines.length > 0) return []
  const boxes = (studio.page.value?.annotations ?? []).filter(a => annotationIds.includes(a.id))
  return boxes.every(isBox) ? boxes.map(a => a.id) : []
})

function openSearch(at?: { clientX: number, clientY: number }, source?: ArrowEnd): void {
  const rect = root.value?.getBoundingClientRect()
  if (!rect || !studio.editable.value) return
  armed.value = null
  searchTyped.value = ''
  const [only, ...others] = selectedCards()
  const boxes = at ? [] : selectedBoxes.value
  const into = !at && others.length === 0 ? only : undefined
  const box = boxes.length > 0 ? areaOf({ kind: 'shape', id: boxes[0]! }) : undefined
  const beside = box && toPane({ x: box.x + box.width + 12, y: box.y })
  const point = at ?? (beside && { clientX: rect.left + beside.x, clientY: rect.top + beside.y }) ?? lastPointer ?? { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 }
  search.value = {
    x: point.clientX - rect.left, y: point.clientY - rect.top, clientX: point.clientX, clientY: point.clientY,
    source, into, ...(boxes.length > 0 ? { boxes } : {}), opener: globalThis.document.activeElement,
  }
}

function closeSearch(): void {
  const opener = search.value?.opener
  search.value = null
  if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
}

/** Turns boxes into what a palette value adds. Their text, place, size, color and arrows stay. */
async function convert(boxes: readonly string[], value: string): Promise<void> {
  const page = pageId.value
  if (!page || !(await usable(value))) return
  const { convertBoxes } = await import('~/studio/convertShape')
  const { command, cards, joined } = convertBoxes(doc.value, board.value, page, boxes, value)
  if (cards.length === 0 || !studio.execute(command)) return
  studio.select(selectionOf(cards.map(cardId)))
  const label = board.value.addLabel(value)
  emit('announce', `${cards.length === 1 ? 'The box is' : `${cards.length} boxes are`} now ${label}.${joined ? ` ${joined === 1 ? 'Its arrow is a connection' : `${joined} arrows are connections`}.` : ''}`)
  await nextTick()
  focusCard(cards[0])
}

/** Places the chosen item centred on the search point, and connects it when the search has a source. */
async function chooseFromSearch(value: string): Promise<void> {
  const open = search.value
  const page = studio.page.value
  if (!open || !flow || !page) return
  search.value = null
  if (open.boxes) return convert(open.boxes, value)
  if (!(await usable(value))) return
  if (open.into && addToCard(value, open.into)) {
    await nextTick()
    focusCard(open.into)
    return
  }
  const position = freePlaceAt(open.clientX, open.clientY)
  if (!open.source) {
    await add(value, position)
  }
  else {
    const { command, card, message } = board.value.addConnected(doc.value, value, position, open.source, page)
    // A refused command (its source was deleted while the code loaded) is reported by execute;
    // focus goes back to where the search was opened from, as when it is closed.
    if (!studio.execute(command)) {
      if (open.opener instanceof HTMLElement && open.opener.isConnected) open.opener.focus()
      return
    }
    selectCard(card)
    reveal([card])
    emit('announce', message)
  }
  await nextTick()
  focusCard(selectedCards()[0])
}

/** Shows a card the project already has at the search point, and selects it. */
async function chooseExisting(card: CardRef): Promise<void> {
  const open = search.value
  search.value = null
  if (open && flow) await placeExisting(card, freePlaceAt(open.clientX, open.clientY))
}

/** Shows a card the project already has on this page, at `at` or where there is room. */
async function placeExisting(card: CardRef, at?: { x: number, y: number }): Promise<void> {
  const page = pageId.value
  if (!page || (card.kind !== 'component' && !(await props.board.need(card.kind)))) return
  if (!studio.execute(showCard(card, at ?? centrePlace() ?? nextFreePosition(doc.value, undefined, undefined, page), page))) return
  selectCard(card)
  reveal([card])
  emit('announce', `Added ${nameOf(card) ?? 'it'} to this page. It is the same item as on the other page, not a copy.`)
  await nextTick()
  focusCard(card)
}

const ghostStyle = computed(() => {
  if (!ghost.value) return undefined
  const scale = viewport.value.zoom
  return {
    width: `${NODE_WIDTH * scale}px`,
    height: `${NODE_HEIGHT * scale}px`,
    transform: `translate(${Math.round(ghost.value.x - (NODE_WIDTH * scale) / 2)}px, ${Math.round(ghost.value.y - (NODE_HEIGHT * scale) / 2)}px)`,
  }
})

/** Joins a line to other cards. A line keeps its kind, so it can only end at a card of that kind. */
function moveEndpoint(edgeId: string, from: CardRef | undefined, to: CardRef | undefined): void {
  const command = from && to && board.value.reconnect(edgeId, from, to)
  if (!command) {
    if (from && to) toast('This line cannot end there. Draw a new arrow instead.')
    return
  }
  if (studio.execute(command)) emit('announce', 'Reconnected.')
}

function onReconnect({ edge, connection }: EdgeReconnectEvent): void {
  if (cancelled) return
  moveEndpoint(edge.id, parseCardId(connection.source), parseCardId(connection.target))
}

// The flow reports connectStart before reconnectStart, so onConnectStart has already taken this
// for a new arrow.
function onReconnectStart(): void {
  reconnecting = true
  dragging = true
  cancelled = false
  link.value = {}
}

function onReconnectEnd({ edge, event, handleType, connectionState }: EdgeReconnectEndEvent): void {
  const wasCancelled = cancelled
  reconnecting = false
  dragging = false
  cancelled = false
  link.value = null
  if (wasCancelled || connectionState.isValid) return
  const point = eventPoint(event)
  const chosen = parseCardId(connectionState.toNode?.id) ?? (point && cardAt(point.clientX, point.clientY))
  if (!chosen) return
  const [source, target] = [parseCardId(edge.source), parseCardId(edge.target)]
  moveEndpoint(edge.id, handleType === 'source' ? source : chosen, handleType === 'source' ? chosen : target)
}

function onDragOver(event: DragEvent): void {
  if (!studio.editable.value || !event.dataTransfer?.types.includes(PALETTE_DRAG_TYPE)) return
  event.preventDefault()
  event.dataTransfer.dropEffect = 'copy'
  const card = event.dataTransfer.types.includes(STEP_DRAG_TYPE) ? cardAt(event.clientX, event.clientY) : undefined
  markDropCard(card?.kind === 'stage' ? cardId(card) : undefined)
}

/**
 * Marks the card a palette drag would add to. The attribute is set on the element directly: the
 * pointer moves far more often than the cards change, and rebuilding them for it would be waste.
 */
let dropCard: Element | null = null
function markDropCard(id?: string): void {
  if (id === (dropCard?.getAttribute('data-id') ?? undefined)) return
  dropCard?.removeAttribute('data-drop-target')
  dropCard = id ? cardElement(id) ?? null : null
  dropCard?.setAttribute('data-drop-target', '')
}

function onDragLeave(event: DragEvent): void {
  if (!(event.relatedTarget instanceof Node && root.value?.contains(event.relatedTarget))) markDropCard()
}

function onDrop(event: DragEvent): void {
  markDropCard()
  const value = event.dataTransfer?.getData(PALETTE_DRAG_TYPE)
  if (!value || !flow) return
  event.preventDefault()
  const card = cardAt(event.clientX, event.clientY)
  const point = flow.screenToFlowPosition({ x: event.clientX, y: event.clientY })
  void usable(value).then((ok) => {
    if (ok && !(card && addToCard(value, card))) void add(value, { x: snapped(point.x - NODE_WIDTH / 2), y: snapped(point.y - NODE_HEIGHT / 2) })
  })
}

/** Room for a card near the centre of the visible canvas. */
function centrePlace(): { x: number, y: number } | undefined {
  const rect = root.value?.getBoundingClientRect()
  if (!flow || !rect) return undefined
  // The search steps outward on a card-sized grid from the centre of the clear area, not of the
  // pane: anchored at the pane centre, the grid can leave no column fully inside the area.
  const area = visibleFlowArea(rect)
  return nextFreePosition(doc.value, { x: Math.round(area.x + (area.width - NODE_WIDTH) / 2), y: Math.round(area.y + (area.height - NODE_HEIGHT) / 2) }, area, pageId.value)
}

/** Adds an item at `at`, or near the centre of the visible canvas. False when the edit was refused. */
async function add(value: string, at?: { x: number, y: number }): Promise<boolean> {
  if (!(await usable(value))) return false
  const page = studio.page.value
  if (!page) return false
  const placed = at ?? centrePlace() ?? nextFreePosition(doc.value, undefined, undefined, page.id)
  const { command, card, label } = board.value.add(value, placed, page)
  if (!studio.execute(command)) return false
  selectCard(card)
  reveal([card])
  emit('announce', `Added ${label}.`)
  return true
}

const phone = useMediaQuery(CANVAS_PHONE_QUERY)
/**
 * Pointer gestures on empty canvas. A plain left drag draws a selection box; the middle and right
 * buttons pan (the library then suppresses the pane's context menu), as do Space + drag (the
 * library's pan activation key) and the Hand tool. Touch pointers skip box selection while any pan
 * button is set, so a one-finger drag still pans. A plain drag already selects, so no key starts a
 * box; Shift or ⌘/Ctrl + click adds to the selection instead.
 */
const PAN_BUTTONS = [1, 2]
const MULTI_SELECT_KEYS = ['Shift', isApplePlatform() ? 'Meta' : 'Control']

/**
 * Pane space the floating controls cover. From 640 px the corner groups (50 px tall, 16 px in)
 * sit along the top. The bottom row has the toolbar (62 px tall, 16 px in) with the hint line above it:
 * about 104 px, or 164 px where the toolbar has a row of its own. On a phone the header is a
 * bar above the canvas, and the toolbar is a row just above the bottom groups, so the bottom band is the taller one.
 *
 * `forPlacement` also keeps clear of where the selection panel shows the card just added: on a
 * wide canvas the right column (the 256 px panel at 16 px, with a margin), on a
 * phone the band above the tool row (the panel is about 160 px tall there), where the library
 * card also stays open for the next one. A card placed there automatically would be hidden at
 * once. Only the automatic spot search uses it; a card dropped there stays where
 * the user put it, and a fit leaves the area alone, because nothing is selected after it.
 */
const chromeInsets = (forPlacement = false): PaneInsets => phone.value
  ? { top: 12, right: 12, bottom: forPlacement ? 312 : 130, left: 12 }
  : { top: 82, right: forPlacement ? 292 : 20, bottom: paneWidth.value >= TOOLS_IN_ROW_WIDTH ? 104 : 164, left: 20 }

/**
 * The pane area where an added card can go without being covered, in flow coordinates. It keeps
 * clear of the panel's column too, unless the pane is too narrow for a card beside it (the library
 * drawer open at tablet widths), where only the controls along the edges count.
 */
function visibleFlowArea(rect: DOMRect): { x: number, y: number, width: number, height: number } {
  const scale = flow!.getViewport().zoom
  const placement = chromeInsets(true)
  const insets = rect.width - placement.left - placement.right >= NODE_WIDTH * scale ? placement : chromeInsets()
  const topLeft = flow!.screenToFlowPosition({ x: rect.left + insets.left, y: rect.top + insets.top })
  return {
    ...topLeft,
    width: Math.max(0, rect.width - insets.left - insets.right) / scale,
    height: Math.max(0, rect.height - insets.top - insets.bottom) / scale,
  }
}

/**
 * Fits everything on the page into the pane area clear of the floating controls, with a margin. The
 * sizes come from the document, not from the rendered cards: the flow measures a new card some
 * frames after it is added, later on a slow device, and its own fit leaves an unmeasured card out.
 */
async function fitClear(content = contentBox(), move: ViewportMove = {}): Promise<void> {
  if (!flow || !content || paneWidth.value === 0 || paneHeight.value === 0) return
  const insets = chromeInsets()
  const px = (value: number) => `${value + 24}px` as const
  const fit = getViewportForBounds(content, paneWidth.value, paneHeight.value, MIN_ZOOM, 1, { top: px(insets.top), right: px(insets.right), bottom: px(insets.bottom), left: px(insets.left) })
  // On a phone the selection panel opens over the lower part of the pane, so a drawing that fits
  // above it moves up there.
  const { x, y, zoom } = fit
  const clear = chromeInsets(true)
  const height = content.height * zoom
  const { dy } = phone.value && height <= paneHeight.value - clear.top - clear.bottom
    ? revealOffset({ x: 0, y: content.y * zoom + y, width: 0, height }, { width: paneWidth.value, height: paneHeight.value }, clear)
    : { dy: 0 }
  await glide({ x, y: y + dy, zoom }, move)
}

type ViewportMove = NonNullable<Parameters<VueFlowInstance['setViewport']>[1]>
interface View { x: number, y: number, zoom: number }

/** Where the view is on its way to, until it arrives or somebody moves the canvas. */
let goal: View | undefined
/** The view once it rests. A view remembered from the middle of a move would be one nobody chose. */
const restingView = (): View => goal ?? flow!.getViewport()

/**
 * Moves the view and waits for it. A move that another one replaces never reports its end, so the
 * wait is little longer than the move. A busy browser can take longer to draw the move, and the
 * view is on its way until then.
 */
async function glide(to: View, move: ViewportMove = {}): Promise<void> {
  goal = to
  const moved = flow!.setViewport(to, move).then(() => {
    if (goal === to) goal = undefined
  })
  await Promise.race([moved, new Promise(resolve => setTimeout(resolve, (move.duration ?? 0) + 100))])
}

/** Someone panning or zooming decides the view from here on; a move of the canvas itself has no event. */
function onMoveStart({ event }: { event: unknown }): void {
  if (event) goal = undefined
}

function onScroll(event: Event): void {
  if (undoBrowserScroll(event, flow, chromeInsets())) goal = undefined
}

/** The view before a group was opened or closed and the view that gave, to go back to if nobody has moved it since. */
let beforeFold: { from: View, to: View, groupId: string } | undefined

/**
 * Shows a group as one card or opens it, and moves the view along: into what opened, and back out.
 * `first` makes the group, in the same undo step.
 */
async function fold(groupId: string, close: boolean, { stay = false, first }: { stay?: boolean, first?: Command } = {}): Promise<boolean> {
  const page = pageId.value
  if (!page || !(await props.board.need('folding'))) {
    if (page) toast.error('That could not be loaded. Check your connection and try again.')
    return false
  }
  const { closeGroup, openGroup, foldEase, FOLD_MS } = board.value.folding!
  const change = close ? closeGroup(groupId, page) : openGroup(groupId, page)
  if (!runTogether(change.label, first ? [first, change] : [change])) return false
  const whole = groupId === WHOLE_PAGE
  // What opened is there to be seen, so nothing is selected and no panel lies over it.
  if (!stay) studio.select(close ? { nodeIds: [], edgeIds: [], groupId } : EMPTY_SELECTION)
  emit('announce', close ? 'Shown as one card.' : 'Opened.')
  const id = `${GROUP_NODE_PREFIX}${groupId}`
  await nextTick()
  if (!flow) return true
  const move: ViewportMove = { duration: motion.reduced.value ? 0 : FOLD_MS, ease: foldEase, interpolate: 'linear' }
  const from = restingView()
  const back = beforeFold && beforeFold.groupId === groupId && sameView(beforeFold.to, from) ? beforeFold.from : undefined
  let moving: Promise<void> | undefined
  if (back && (close || whole)) moving = glide(back, move)
  else {
    const area = whole ? contentBox() : close ? closed.value.find(card => card.id === id)?.box : studio.page.value?.layout.groups.find(g => g.groupId === groupId)
    if (close && !whole) reveal([], area, move)
    else moving = fitClear(area, move)
  }
  beforeFold = { from, to: restingView(), groupId }
  // The focus goes to what opened or closed, unless the user has gone on to something else meanwhile.
  let busy = false
  const note = () => {
    busy = true
  }
  const inputs = ['pointerdown', 'keydown'] as const
  for (const type of inputs) globalThis.addEventListener(type, note, true)
  try {
    await moving
  }
  finally {
    for (const type of inputs) globalThis.removeEventListener(type, note, true)
  }
  if (!stay && !busy && !globalThis.document.activeElement?.matches('input, textarea')) cardElement(id)?.focus({ preventScroll: true })
  return true
}

/** Undo and redo of opening or closing a group take the view back as well, if nobody has moved it since. */
function viewBeforeFold(): void {
  if (!flow || !beforeFold || !board.value.folding || !sameView(beforeFold.to, restingView())) return
  const { from, to, groupId } = beforeFold
  beforeFold = { from: to, to: from, groupId }
  void glide(from, { duration: motion.reduced.value ? 0 : board.value.folding.FOLD_MS, ease: board.value.folding.foldEase, interpolate: 'linear' })
}

const isClosed = (id: string) => closed.value.some(card => card.id === id)
const sameView = (a: View, b: View) => Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.zoom - b.zoom) < 0.001
provide(FOLD_GROUP, (groupId, close) => void fold(groupId, close))

/**
 * Turns the selection into one card, or opens it. With nothing selected, or with everything, it is
 * the whole page (`everything` asks for that whatever is selected); several items become a group first, whose name then opens for typing.
 */
async function foldSelection(everything = false): Promise<void> {
  const page = studio.page.value
  if (!page) return
  if (page.layout.collapsed) return void fold(WHOLE_PAGE, false)
  const { groupId } = studio.selection.value
  if (everything) return void fold(WHOLE_PAGE, true)
  if (groupId) return void fold(groupId, !isClosed(`${GROUP_NODE_PREFIX}${groupId}`))
  const items = selectedItems()
  const all = itemsInGroup(doc.value, page, WHOLE_PAGE)
  if (all.length === 0) return
  // Right after a group opened, the same key closes it again.
  const opened = beforeFold && flow && page.layout.groups.some(g => g.groupId === beforeFold!.groupId && !g.collapsed) && sameView(beforeFold.to, restingView()) ? beforeFold.groupId : undefined
  if (items.length === 0 && opened) return void fold(opened, true)
  if (items.length === 0 || items.length === all.length) return void fold(WHOLE_PAGE, true)
  const keys = items.map(endNodeId)
  const existing = page.layout.groups.find(g => sameList(itemsInGroup(doc.value, page, g.groupId).map(endNodeId), keys))
  if (existing) return void fold(existing.groupId, true)
  const made = groupItems(items, page.id)
  if (await fold(made.groupId, true, { first: made.command })) requestGroupRename(made.groupId)
}

/**
 * Pans, without zooming, just far enough that items are fully visible and clear of the floating
 * controls. A search near the centre can place a card off screen when the centre is crowded, and a
 * drop near an edge leaves part of the card outside the pane.
 */
function reveal(items: readonly ArrowEnd[], box: Box | undefined = spanOf(items.flatMap(item => areaOf(item) ?? [])), move: ViewportMove = {}, insets = chromeInsets()): View | undefined {
  if (!flow || !box) return undefined
  const { x, y, zoom: scale } = restingView()
  const rect = { x: box.x * scale + x, y: box.y * scale + y, width: box.width * scale, height: box.height * scale }
  const { dx, dy } = revealOffset(rect, { width: paneWidth.value, height: paneHeight.value }, insets)
  const to = { x: x + dx, y: y + dy, zoom: scale }
  if (dx !== 0 || dy !== 0) void glide(to, move)
  return to
}

function onInit(instance: VueFlowInstance): void {
  flow = instance
  started.value = true
  viewport.value = instance.getViewport()
  if (pageEmpty.value) {
    const { x, y, zoom } = layoutOf(doc.value, pageId.value).viewport
    void instance.setViewport({ x, y, zoom })
  }
}

// Another page opens fitted to what it shows, or at its saved view when it is empty.
watch(pageId, async () => {
  beforeCover = beforeNarrow = beforeFold = goal = undefined
  armed.value = null
  drawing.value = null
  groupHint.value = false
  await nextTick()
  dragged.value = []
  if (!flow) return
  if (pageEmpty.value) {
    const { x, y, zoom } = layoutOf(doc.value, pageId.value).viewport
    void flow.setViewport({ x, y, zoom })
  }
  else {
    fitted = false
    fitFirst()
  }
})

const root = useTemplateRef<HTMLElement>('root')
const stopLoading = ['pointermove', 'pointerdown', 'keydown'].map(type => useEventListener(root, type, () => {
  stopLoading.forEach(stop => stop())
  void import('~/studio/canvasMotion').then(({ createCanvasMotion }) => {
    if (root.value && foldLayer.value) play = createCanvasMotion(root.value, foldLayer.value, shifts)
  }, () => undefined)
}, { capture: true, passive: true }))
onScopeDispose(() => play?.stop())

useEventListener(root, 'pointerdown', () => {
  swallowClick = false
  pointerPressed = true
}, { capture: true })

// The release's click follows pointerup in the same task, so a held-back rebuild waits one task
// and the click lands on the nodes it was pressed on.
function releasePointer(): void {
  pointerPressed = false
  if (!rebuildOnRelease) return
  rebuildOnRelease = false
  setTimeout(rebuild)
}
useEventListener(globalThis.window, 'pointerup', releasePointer, { capture: true })
useEventListener(globalThis.window, 'pointercancel', releasePointer, { capture: true })
// A press can end without either event reaching the page, when the window loses focus mid-press
// (a system menu or an app switch); release then too, so validation results are not held back.
useEventListener(globalThis.window, 'blur', releasePointer)
useEventListener(root, 'click', (event) => {
  if (!swallowClick) return
  swallowClick = false
  event.stopPropagation()
}, { capture: true })

// A finger's press also sends touchstart, which the flow's own dragging listens to and which taking
// the pointer event does not cancel (a mouse press has no such second path). The pointer event comes
// first, so by now a press taken for placing, drawing or an arrow end has set the swallow.
useEventListener(root, 'touchstart', (event) => {
  if (swallowClick) event.stopPropagation()
}, { capture: true, passive: true })

// Placement listeners come after the reset above, so the swallow they set survives it.
useEventListener(root, 'pointermove', (event: PointerEvent) => {
  lastPointer = { clientX: event.clientX, clientY: event.clientY }
})
useEventListener(root, 'pointerleave', () => {
  lastPointer = null
})
// Double-click on empty canvas (the pane itself, not an item or a control) writes text there.
useEventListener(root, 'dblclick', (event: MouseEvent) => {
  const page = pageId.value
  if (!(event.target instanceof Element && event.target.classList.contains('vue-flow__pane')) || !flow || !page || !studio.editable.value || drawTool.value || props.panMode) return
  const point = toFlow(panePoint(event))
  create(page, { shape: 'text', x: point.x, y: point.y - DEFAULT_BOX.text.height / 2, ...DEFAULT_BOX.text })
})
useEventListener(globalThis.window, 'pointermove', (event: PointerEvent) => {
  if (!armed.value) return
  const rect = root.value?.getBoundingClientRect()
  const inside = rect && event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom
  ghost.value = inside ? { x: event.clientX - rect.left, y: event.clientY - rect.top } : null
})
/**
 * Whether a press is for a floating control (a button, a toolbar) or a field, which keep their clicks.
 * Cards and shapes are placed on and drawn over, though the canvas marks each as a group too.
 */
function pressesControl(event: PointerEvent): boolean {
  const control = event.target instanceof Element ? event.target.closest('button, [role="group"], input, textarea') : null
  return !!control && (!control.closest('.vue-flow__node') || control.matches('input, textarea'))
}
useEventListener(root, 'pointerdown', (event: PointerEvent) => {
  if (!armed.value || event.button !== 0 || pressesControl(event)) return
  event.preventDefault()
  event.stopPropagation()
  swallowClick = true
  placeAt(event.clientX, event.clientY)
}, { capture: true })
// A tab that becomes read-only, or a switch to the Hand tool, ends placement and drawing.
watch(() => [studio.editable.value, props.panMode] as const, ([editable, pan]) => {
  if (editable && !pan) return
  armed.value = null
  drawTool.value = null
})
watch(drawTool, (tool) => {
  drawing.value = null
  if (tool) armed.value = null
})
watch(armed, (value) => {
  if (value) drawTool.value = null
})
// Something new goes among the other items, so a page shown as one card opens for it.
watch(() => armed.value ?? drawTool.value, (tool) => {
  if (tool && tool !== 'eraser' && studio.page.value?.layout.collapsed) void fold(WHOLE_PAGE, false)
})

/**
 * Drawing: with a drawing tool chosen, a drag on the canvas (over anything but a control) draws
 * the shape from corner to corner, the line from start to end, or the pen's stroke; a click
 * without a drag places a shape at its default size, and starts a line that the next click ends
 * (`open`). The frame tool groups the cards fully inside the rectangle drawn, and the eraser
 * deletes what it passes over. Like placement, the pointer is taken in the capture phase, before
 * the flow.
 */
interface Drawing {
  tool: DrawTool
  start: { x: number, y: number }
  end: { x: number, y: number }
  from?: ArrowEnd
  /** A line whose start was clicked: `waiting` for the click that ends it, then `ending`. */
  open?: 'waiting' | 'ending'
  /** The pen's stroke, in flow coordinates. */
  stroke?: Array<{ x: number, y: number }>
  /** The clean shape the stroke becomes when the pen is lifted, and its preview; there once the pen was held still. */
  clean?: { shape: PenShape, path: string }
}
const drawing = shallowRef<Drawing | null>(null)
type BoxTool = 'rectangle' | 'ellipse' | 'diamond' | 'text' | 'note'
const DEFAULT_BOX: Record<BoxTool, { width: number, height: number }> = {
  rectangle: { width: 160, height: 100 },
  ellipse: { width: 160, height: 100 },
  diamond: { width: 160, height: 120 },
  text: { width: 200, height: 40 },
  note: { width: 200, height: 140 },
}
const SHAPE_WORD: Record<NewAnnotation['shape'], string> = { rectangle: 'box', ellipse: 'oval', diamond: 'diamond', text: 'text', note: 'note', arrow: 'arrow', draw: 'drawing' }
/** How long the pen is held still, and how far it may tremble meanwhile, for the stroke to become a clean shape. */
const HOLD_MS = 450
const HOLD_SLOP = 4
/** A move this far after that goes back to the stroke. */
const FREE_AGAIN = 14
let held = { x: 0, y: 0 }
let holdTimer: ReturnType<typeof setTimeout> | undefined

/** Starts waiting anew for the pen to be held still at `point`. */
function waitForHold(point: { x: number, y: number }): void {
  held = point
  clearTimeout(holdTimer)
  holdTimer = setTimeout(cleanStroke, HOLD_MS)
}

async function cleanStroke(): Promise<void> {
  const at = held
  // Without the code that finds shapes the stroke simply stays as it was drawn.
  const shapes = await import('~/studio/penShapes').catch(() => undefined)
  if (!shapes) return
  const { penShape, penShapePath } = shapes
  // The pen may have moved on, or have been lifted, while the code loaded.
  if (!drawing.value?.stroke || held !== at) return
  const shape = penShape(drawing.value.stroke)
  if (!shape) return
  drawing.value = { ...drawing.value, clean: { shape, path: penShapePath(shape, toPane) } }
}
watch(drawing, (current) => {
  if (!current) clearTimeout(holdTimer)
})
onScopeDispose(() => clearTimeout(holdTimer))

const isLineTool = (tool: DrawTool | null | undefined) => tool === 'arrow' || tool === 'line'

function panePoint(event: { clientX: number, clientY: number }): { x: number, y: number } {
  const rect = root.value!.getBoundingClientRect()
  return { x: event.clientX - rect.left, y: event.clientY - rect.top }
}

/** What the eraser has passed over since the pointer went down, by canvas id, with its element. */
const erased = new Map<string, { element: Element, line: boolean }>()
let erasing = false

function eraseAt({ clientX, clientY }: { clientX: number, clientY: number }): void {
  const element = globalThis.document.elementFromPoint(clientX, clientY)?.closest('.vue-flow__node, .vue-flow__edge')
  const id = element?.getAttribute('data-id')
  // A frame is a backdrop: erasing inside it must not take the group away. A closed group is a card like any other.
  if (!element || !id || (id.startsWith(GROUP_NODE_PREFIX) && !isClosed(id)) || !root.value?.contains(element)) return
  erased.set(id, { element, line: element.classList.contains('vue-flow__edge') })
  element.setAttribute('data-erasing', '')
}

function clearErased(): void {
  erasing = false
  for (const { element } of erased.values()) element.removeAttribute('data-erasing')
  erased.clear()
}

function finishErasing(): void {
  const ids = [...erased]
  clearErased()
  if (ids.length > 0) emit('erase', selectionOf(withInside(ids.filter(([, item]) => !item.line).map(([id]) => id)), ids.filter(([, item]) => item.line).map(([id]) => id)))
}

useEventListener(root, 'pointerdown', (event: PointerEvent) => {
  const tool = drawTool.value
  if (!tool || !studio.editable.value || event.button !== 0 || !flow) return
  if (pressesControl(event)) return
  event.preventDefault()
  event.stopPropagation()
  // Taking the press keeps the focus where it is; a name or text being edited is finished first. The
  // menu the tool came from has the focus until it has faded out, and would take the next tool's key.
  const focused = globalThis.document.activeElement
  if (focused instanceof HTMLElement && (root.value?.contains(focused) || focused.closest('[role="menu"]'))) focused.blur()
  swallowClick = true
  if (tool === 'eraser') {
    erasing = true
    eraseAt(event)
    return
  }
  const point = panePoint(event)
  if (drawing.value?.open === 'waiting') {
    drawing.value = { ...drawing.value, end: point, open: 'ending' }
    return
  }
  const from = isLineTool(tool) ? targetAt(toFlow(point))?.end : undefined
  drawing.value = { tool, start: point, end: point, ...(from ? { from } : {}), ...(tool === 'draw' ? { stroke: [toFlow(point)] } : {}) }
  if (tool === 'draw') waitForHold(point)
}, { capture: true })

useEventListener(globalThis.window, 'pointermove', (event: PointerEvent) => {
  if (!root.value) return
  // A fast stroke moves further than one event tells; the browser keeps the points in between.
  const passed = () => event.getCoalescedEvents?.() ?? []
  if (erasing) for (const at of [...passed(), event]) eraseAt(at)
  if (drawing.value) {
    const { stroke, clean, ...rest } = drawing.value
    const point = panePoint(event)
    const strayed = Math.hypot(point.x - held.x, point.y - held.y)
    if (clean && strayed <= FREE_AGAIN) return
    if (stroke && strayed > HOLD_SLOP) waitForHold(point)
    const points = passed()
    drawing.value = { ...rest, end: point, ...(stroke ? { stroke: [...stroke, ...(points.length > 0 ? points : [event]).map(at => toFlow(panePoint(at)))] } : {}) }
  }
  if (endDrag.value) moveEndDrag(panePoint(event))
  if (link.value) link.value = { ...link.value, point: panePoint(event) }
  hoverPoint.value = isLineTool(drawTool.value) ? panePoint(event) : null
})

useEventListener(globalThis.window, 'pointerup', () => {
  if (erasing) finishErasing()
  if (drawing.value) finishDrawing()
  if (endDrag.value) finishEndDrag()
})

function toFlow(point: { x: number, y: number }): { x: number, y: number } {
  const { x, y, zoom: scale } = flow!.getViewport()
  return { x: Math.round((point.x - x) / scale), y: Math.round((point.y - y) / scale) }
}

function finishDrawing(): void {
  const current = drawing.value
  const page = pageId.value
  if (!current || !flow || !page || current.open === 'waiting') return
  const { tool, from } = current
  const start = toFlow(current.start)
  const end = toFlow(current.end)
  const moved = Math.hypot(current.end.x - current.start.x, current.end.y - current.start.y) >= 6
  if (isLineTool(tool) && !moved && !current.open) {
    drawing.value = { ...current, open: 'waiting' }
    return
  }
  drawing.value = null
  // The pen stays: a drawing is seldom one stroke.
  if (!props.keepTool && tool !== 'draw') drawTool.value = null
  const rect = { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y), width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y) }
  switch (tool) {
    case 'eraser':
      return
    case 'draw':
      if (!current.clean) create(page, { shape: 'draw', points: penStroke(current.stroke ?? [start]) })
      else if ('start' in current.clean.shape) drawLine(page, current.clean.shape, targetAt(current.clean.shape.start, undefined, PEN_SLOP)?.end, PEN_SLOP)
      else create(page, current.clean.shape)
      return
    case 'frame': {
      if (!moved) return
      const { command, groupId } = frameItems(rect, page)
      if (studio.execute(command)) {
        studio.select({ nodeIds: [], edgeIds: [], groupId })
        emit('announce', 'Grouped what is inside the frame.')
      }
      return
    }
    case 'arrow':
    case 'line': {
      if (!moved) return
      drawLine(page, { shape: tool, start, end }, from)
      return
    }
    default: {
      const size = DEFAULT_BOX[tool]
      create(page, { shape: tool, ...(moved ? rect : { x: start.x - size.width / 2, y: start.y - size.height / 2, ...size }) })
    }
  }
}

/** A line or an arrow, attached to what is at its ends; an arrow between two items joins them. */
function drawLine(page: string, { shape, start, end }: { shape: 'line' | 'arrow', start: { x: number, y: number }, end: { x: number, y: number } }, from: ArrowEnd | undefined, reach = ATTACH_SLOP): void {
  const to = targetAt(end, from, reach)?.end
  if (shape === 'arrow' && from && to) {
    join(from, to)
    return
  }
  create(page, { shape: 'arrow', points: [start, end], ...(shape === 'line' ? { style: { arrowheads: 'none' } } : {}), ...(from ? { start: from } : {}), ...(to ? { end: to } : {}) })
}

/** Keyboard path: draws the chosen shape at its usual size in the visible area. Lines join items with C. */
function drawInView(): void {
  const page = pageId.value
  const size = DEFAULT_BOX[drawTool.value as BoxTool]
  const at = centrePlace()
  if (!size || !page || !at || !studio.editable.value) return
  create(page, { shape: drawTool.value as BoxTool, ...at, ...size })
  if (!props.keepTool) drawTool.value = null
}

/** Adds a drawing and selects it; a shape opens its text, unless the tool stays for the next one, as the pen does. */
function create(page: string, input: NewAnnotation): void {
  const { command, annotationId } = addAnnotation(page, input)
  if (!studio.execute(command)) return
  inMotion()?.drawn()
  const { shape } = input
  const ends = shape === 'arrow' ? [input.start, input.end].filter(Boolean).length : 0
  emit('announce', `Added ${SHAPE_WORD[shape]}${ends ? `, attached at ${ends === 2 ? 'both ends' : 'one end'}` : ''}.`)
  // Text and a note are nothing without words, so those always open.
  const writes = shape === 'text' || shape === 'note'
  if (drawTool.value === 'draw' || (props.keepTool && drawTool.value && !writes)) return
  studio.select({ nodeIds: [], edgeIds: [], annotationIds: [annotationId] })
  if (shape !== 'arrow') editText(annotationId)
}

// --- Attaching arrows ------------------------------------------------------------------------
// An arrow attaches to a card or a box shape where it starts or ends: drawn from or onto
// one with the Arrow tool, pulled out of a selected shape's connection points, or by dragging a
// selected arrow's end handle onto one. The target under the pointer is outlined, with its
// connection points, so the user sees what the end will attach to before letting go.

/** How far outside a target (in screen pixels) an end still attaches to it. */
const ATTACH_SLOP = 8
/** The same for a line made from a pen stroke: a hand stops short more often than a pointer does. */
const PEN_SLOP = 20

const sameEnd = (a: ArrowEnd, b: ArrowEnd) => a.kind === b.kind && a.id === b.id

/** The topmost card or box shape at a flow point: the highest layer, then the one drawn last. */
function targetAt(point: { x: number, y: number }, exclude?: ArrowEnd, reach = ATTACH_SLOP): { end: ArrowEnd, box: TargetBox } | undefined {
  const page = studio.page.value
  if (!page || !flow) return undefined
  const slop = reach / flow.getViewport().zoom
  const hits = (b: TargetBox) => point.x >= b.x - slop && point.x <= b.x + b.width + slop && point.y >= b.y - slop && point.y <= b.y + b.height + slop
  const layers = new Map(flowNodes.value.map(n => [n.id, n.zIndex ?? 0]))
  const candidates = [...pageItems(), ...closed.value.flatMap(card => endOf(card.id) ?? [])]
    .map((end, order) => ({ end, order, layer: layers.get(endNodeId(end)) ?? 0 }))
    .sort((a, b) => b.layer - a.layer || b.order - a.order)
  for (const { end } of candidates) {
    if (exclude && (sameEnd(end, exclude) || holds(doc.value, page, exclude, end))) continue
    const box = targetBox(page, end)
    if (box && hits(box)) return { end, box }
  }
  // An open group is held at its frame or its name, so that lines can still be drawn inside it.
  for (const { groupId: id, collapsed } of page.layout.collapsed ? [] : page.layout.groups) {
    const end: ArrowEnd = { kind: 'group', id }
    const box = targetBox(page, end)
    if (collapsed || !box || !hits(box) || (exclude && (sameEnd(end, exclude) || holds(doc.value, page, end, exclude)))) continue
    const within = point.x > box.x + slop && point.x < box.x + box.width - slop && point.y > box.y + Math.max(slop, GROUP_LABEL_SPACE) && point.y < box.y + box.height - slop
    if (!within) return { end, box }
  }
  return undefined
}

/** The pointer over the pane while the Arrow or Line tool is chosen, for the hover outline. */
const hoverPoint = shallowRef<{ x: number, y: number } | null>(null)

/** A selected arrow's end being dragged: which end, and the pointer in pane pixels. */
const endDrag = shallowRef<{ arrowId: string, side: ArrowSide, point: { x: number, y: number } } | null>(null)

/** The one drawing selected, with nothing else. */
const onlyDrawing = computed(() => {
  const { nodes, lines } = canvasIdsOf(studio.selection.value)
  if (nodes.length !== 1 || lines.length > 0 || !studio.editable.value) return undefined
  const end = endOf(nodes[0])
  return end?.kind === 'shape' ? studio.page.value?.annotations.find(a => a.id === end.id) : undefined
})
const selectedArrow = computed(() => (onlyDrawing.value?.shape === 'arrow' && (onlyDrawing.value.points?.length ?? 0) >= 2 ? onlyDrawing.value : undefined))
const selectedShape = computed(() => (onlyDrawing.value && !onlyDrawing.value.points && !drawTool.value && !props.panMode ? onlyDrawing.value : undefined))

const toPane = (p: { x: number, y: number }) => ({ x: p.x * viewport.value.zoom + viewport.value.x, y: p.y * viewport.value.zoom + viewport.value.y })

/** The four side midpoints of a box, in pane pixels: where its connection points show. */
function connectionPoints(box: TargetBox): Array<{ side: string, x: number, y: number }> {
  const a = toPane({ x: box.x, y: box.y })
  const b = toPane({ x: box.x + box.width, y: box.y + box.height })
  const cx = (a.x + b.x) / 2
  const cy = (a.y + b.y) / 2
  return [{ side: 'top', x: cx, y: a.y }, { side: 'right', x: b.x, y: cy }, { side: 'bottom', x: cx, y: b.y }, { side: 'left', x: a.x, y: cy }]
}

/** The target outlined under the pointer: while drawing an arrow, dragging an end, or hovering with the Arrow or Line tool. */
const attachTarget = computed(() => {
  // The reactive inputs are read before the flow check: a computed that returns before reading
  // any of them (the flow is set up after mount) would never re-run.
  const d = drawing.value
  const drag = endDrag.value
  const hover = hoverPoint.value
  const pulled = link.value
  void viewport.value
  if (!flow) return undefined
  if (d && isLineTool(d.tool)) return targetAt(toFlow(d.end), d.from)
  if (pulled?.point) return targetAt(toFlow(pulled.point), pulled.from)
  if (drag && selectedArrow.value) {
    const other = drag.side === 'start' ? selectedArrow.value.end : selectedArrow.value.start
    return targetAt(toFlow(drag.point), other)
  }
  if (isLineTool(drawTool.value) && hover && !d) return targetAt(toFlow(hover))
  return undefined
})

const attachOutline = computed(() => {
  const target = attachTarget.value
  if (!target) return undefined
  const a = toPane({ x: target.box.x, y: target.box.y })
  const b = toPane({ x: target.box.x + target.box.width, y: target.box.y + target.box.height })
  return {
    style: { left: `${a.x - 4}px`, top: `${a.y - 4}px`, width: `${b.x - a.x + 8}px`, height: `${b.y - a.y + 8}px` },
    round: target.box.outline === 'ellipse',
    points: connectionPoints(target.box),
  }
})

/** The one box shape or open group selected; a card has connection points of its own. */
const connectorOwner = computed<ArrowEnd | undefined>(() => {
  if (selectedShape.value) return { kind: 'shape', id: selectedShape.value.id }
  const { groupId } = studio.selection.value
  if (!groupId || isClosed(`${GROUP_NODE_PREFIX}${groupId}`) || !studio.editable.value || drawTool.value || props.panMode) return undefined
  return { kind: 'group', id: groupId }
})
/** Its connection points; pulling one out draws an arrow attached to it. */
const shapeConnectors = computed(() => {
  const page = studio.page.value
  void viewport.value
  const box = page && connectorOwner.value && targetBox(page, connectorOwner.value)
  return box ? connectionPoints(box) : []
})

/** The selected arrow's end handles, in pane pixels. */
const arrowHandles = computed(() => {
  const arrow = selectedArrow.value
  if (!arrow || endDrag.value) return []
  void viewport.value
  const points = arrow.points!
  return (['start', 'end'] as const).map((side) => {
    const p = toPane(side === 'start' ? points[0]! : points[points.length - 1]!)
    return { side, x: p.x, y: p.y, attached: !!arrow[side] }
  })
})

useEventListener(root, 'pointerdown', (event: PointerEvent) => {
  if (event.button !== 0 || !(event.target instanceof Element) || !studio.editable.value) return
  const connector = event.target.closest<HTMLElement>('[data-arrow-from]')
  const handle = event.target.closest<HTMLElement>('[data-arrow-end]')
  if (!connector && !handle) return
  event.preventDefault()
  event.stopPropagation()
  swallowClick = true
  ;(event.target as Element).releasePointerCapture?.(event.pointerId)
  const point = panePoint(event)
  if (connector) {
    drawing.value = { tool: 'arrow', start: point, end: point, from: endOf(connector.dataset.arrowFrom) }
    return
  }
  if (selectedArrow.value) endDrag.value = { arrowId: selectedArrow.value.id, side: handle!.dataset.arrowEnd as ArrowSide, point }
}, { capture: true })

/** Shows the dragged end where the pointer is (the other end still routed to its target). */
function moveEndDrag(point: { x: number, y: number }): void {
  const drag = endDrag.value
  const arrow = selectedArrow.value
  const page = studio.page.value
  if (!drag || !arrow || !page || !flow) return
  endDrag.value = { ...drag, point }
  const points = [...arrow.points!]
  points[drag.side === 'start' ? 0 : points.length - 1] = toFlow(point)
  const other = drag.side === 'start' ? arrow.end : arrow.start
  const routed = routePoints(points, drag.side === 'end' && other ? targetBox(page, other) : undefined, drag.side === 'start' && other ? targetBox(page, other) : undefined)
  const box = arrowBox(routed)
  const id = `${ANNOTATION_NODE_PREFIX}${arrow.id}`
  const current = flow.getNode(id)
  if (current) flow.updateNode(id, { position: { x: box.x, y: box.y }, data: { ...current.data, points: routed.map(p => ({ x: p.x - box.x, y: p.y - box.y })) } })
}

function finishEndDrag(): void {
  const drag = endDrag.value
  endDrag.value = null
  const page = pageId.value
  if (!drag || !page || !flow) return
  const arrow = studio.page.value?.annotations.find(a => a.id === drag.arrowId)
  const other = arrow && (drag.side === 'start' ? arrow.end : arrow.start)
  const hit = targetAt(toFlow(drag.point), other)?.end
  if (studio.execute(moveArrowEnd(page, drag.arrowId, drag.side, toFlow(drag.point), hit))) {
    emit('announce', hit ? 'Arrow attached.' : (arrow?.[drag.side] ? 'Arrow detached.' : 'Arrow end moved.'))
  }
  else rebuild()
}

/** The shape or frame being drawn, in pane pixels. */
const drawingBox = computed(() => {
  const d = drawing.value
  if (!d || isLineTool(d.tool) || d.stroke) return undefined
  return { left: `${Math.min(d.start.x, d.end.x)}px`, top: `${Math.min(d.start.y, d.end.y)}px`, width: `${Math.abs(d.end.x - d.start.x)}px`, height: `${Math.abs(d.end.y - d.start.y)}px` }
})
/** The pen's stroke so far, or the clean shape it becomes, in pane pixels. */
const strokePath = computed(() => drawing.value?.clean?.path ?? (drawing.value?.stroke ? penPath(drawing.value.stroke.map(toPane)) : undefined))

/** ⌘/Ctrl + an arrow key: a box beside the selected card or box, already joined to it, ready for its text. */
function addBeside(dx: -1 | 0 | 1, dy: -1 | 0 | 1): void {
  const { nodes } = canvasIdsOf(studio.selection.value)
  const from = nodes.length === 1 ? endOf(nodes[0]) : undefined
  if (!from || (from.kind === 'group' && !isClosed(nodes[0]!))) return
  const page = studio.page.value
  const made = page && connectedBox(page, from, pageItems(), dx, dy)
  if (!made || !runTogether('Add connected box', made.commands)) return
  const item: ArrowEnd = { kind: 'shape', id: made.annotationId }
  studio.select(selectionOf([endNodeId(item)]))
  reveal([item])
  emit('announce', 'Added a connected box. Type its text.')
  editText(made.annotationId)
}

/**
 * Touch long-press: holding a finger still on a component or shape for half a second adds it to
 * the selection, or takes it out, as Shift-click does with a mouse. A one-finger drag still moves
 * the item or pans, and a second finger (a pinch zoom) cancels the press.
 */
const LONG_PRESS_MS = 500
const LONG_PRESS_SLOP = 10
let press: { pointerId: number, x: number, y: number, timer: ReturnType<typeof setTimeout> } | null = null
const activeTouches = new Set<number>()

function cancelPress(): void {
  if (press) clearTimeout(press.timer)
  press = null
}

useEventListener(root, 'pointerdown', (event: PointerEvent) => {
  if (event.pointerType === 'mouse') return
  activeTouches.add(event.pointerId)
  cancelPress()
  if (activeTouches.size > 1 || props.panMode || drawTool.value || armed.value) return
  const element = event.target instanceof Element ? event.target.closest<HTMLElement>('.vue-flow__node') : null
  const flowId = element?.dataset.id
  if (!flowId || !endOf(flowId) || (flowId.startsWith(GROUP_NODE_PREFIX) && !isClosed(flowId))) return
  press = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, timer: setTimeout(() => togglePressed(flowId), LONG_PRESS_MS) }
}, { capture: true })

useEventListener(globalThis.window, 'pointermove', (event: PointerEvent) => {
  if (press && event.pointerId === press.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > LONG_PRESS_SLOP) cancelPress()
})

function endTouch(event: PointerEvent): void {
  activeTouches.delete(event.pointerId)
  if (press?.pointerId === event.pointerId) cancelPress()
}
useEventListener(globalThis.window, 'pointerup', endTouch)
useEventListener(globalThis.window, 'pointercancel', endTouch)

function togglePressed(flowId: string): void {
  press = null
  // The finger's release would otherwise click the item and select it alone.
  swallowClick = true
  const { nodes } = canvasIdsOf({ ...studio.selection.value, groupId: undefined })
  const had = nodes.includes(flowId)
  const next = had ? nodes.filter(id => id !== flowId) : [...nodes, flowId]
  studio.select(next.length > 0 ? selectionOf(next) : EMPTY_SELECTION)
  emit('announce', `${had ? 'Removed from' : 'Added to'} the selection. ${next.length} selected.`)
  showGroupHint()
}

// A touch the browser takes over (a scroll or system gesture) ends whatever it was drawing.
useEventListener(globalThis.window, 'pointercancel', () => {
  drawing.value = null
  clearErased()
  if (endDrag.value) {
    endDrag.value = null
    rebuild()
  }
})

/**
 * After a box selection of two or more items, a small Group (⌘G) button shows just above
 * them, since grouping is the usual next step; it goes once the selection changes.
 */
const groupHint = shallowRef(false)

function showGroupHint(): void {
  const count = selectedItems().length
  groupHint.value = studio.editable.value && count >= 2
  if (groupHint.value) emit('announce', `${count} items selected. Press ${keyLabel('mod+g')} to group them.`)
}

const groupHintStyle = computed(() => {
  if (!groupHint.value) return undefined
  const boxes = selectedItems().flatMap(item => areaOf(item) ?? [])
  const span = boxes.length < 2 ? undefined : spanOf(boxes)
  if (!span) return undefined
  const { x, y, zoom: scale } = viewport.value
  return { left: `${Math.round((span.x + span.width / 2) * scale + x)}px`, top: `${Math.max(8, Math.round(span.y * scale + y - 40))}px` }
})

/**
 * Enter on what is focused and selected edits it: a card's or a group's name, a drawing's text, and
 * a connection in its popover. It opens a closed group, selected or not, as its button does. Enter or
 * Space on a focused line selects it first: @xyflow/vue 2.1.0
 * renders its edge handler as `onKeyDown`, which Vue binds to a "key-down" event that never fires,
 * so those keys do nothing there. It listens in the capture phase: a card's own handler selects it on
 * Enter, and after that a first press would look like the second one, which edits.
 */
function onKeydown(event: KeyboardEvent): void {
  if ((event.key !== 'Enter' && event.key !== ' ') || props.panMode || !(event.target instanceof Element)) return
  const { nodes, lines } = canvasIdsOf(studio.selection.value)
  const nodeId = event.target.matches('.vue-flow__node') ? event.target.getAttribute('data-id') : null
  if (nodeId) {
    if (event.key !== 'Enter' || !studio.editable.value) return
    const opens = isClosed(nodeId)
    if (!opens && (nodes.length !== 1 || nodes[0] !== nodeId)) return
    event.preventDefault()
    if (opens) {
      // The card's own handler would select what is opening.
      event.stopPropagation()
      void fold(nodeId.slice(GROUP_NODE_PREFIX.length), false)
    }
    else emit('action', 'rename')
    return
  }
  const edgeId = event.target.closest('.vue-flow__edge')?.getAttribute('data-id')
  if (!edgeId) return
  event.preventDefault()
  if (lines.length === 1 && lines[0] === edgeId && nodes.length === 0) {
    const anchor = root.value?.querySelector<HTMLElement>('[data-edit-connection]')
    if (anchor) studio.connectionEditor.value = { edgeId, anchor }
    return
  }
  studio.select(selectionOf([], [edgeId]))
  emit('announce', 'Connection selected. Press Enter to edit it.')
  // Selecting rebuilds the edges, which can replace the focused element; keep focus on the edge.
  void nextTick(() => {
    const element = root.value?.querySelector<SVGElement>(`.vue-flow__edge[data-id="${CSS.escape(edgeId)}"]`)
    if (element && globalThis.document.activeElement !== element) element.focus()
  })
}

/** The arrow keys act on the selection while the canvas, or nothing at all, has the focus. */
function canNudge(event: KeyboardEvent): boolean {
  const { target } = event
  const onCanvas = target === globalThis.document.body || target === globalThis.document.getElementById('main')
    || (target instanceof Element && !!root.value?.contains(target) && !target.closest('button, input, textarea, [role="dialog"], [role="menu"], [role="listbox"]'))
  return studio.editable.value && onCanvas && canvasIdsOf(studio.selection.value).nodes.length > 0
}

function nudgeSelection(event: KeyboardEvent, dx: number, dy: number): void {
  // Vue Flow handles arrow keys on the wrapper by moving only its transient view.
  event.stopPropagation()
  const page = studio.page.value
  if (!page) return
  const { groupId, annotationIds = [] } = studio.selection.value
  const cards = selectedCards()
  const places = cards.flatMap((card) => {
    const place = placeOf(page, card)
    return place ? [{ ...card, x: place.x + dx, y: place.y + dy }] : []
  })
  const moved = runTogether('Move selection', [
    ...(groupId ? [moveGroup(groupId, dx, dy, page.id)] : []),
    ...(places.length > 0 ? [moveCards(places, page.id)] : []),
    ...(annotationIds.length > 0 ? [moveAnnotations(page.id, annotationIds.map(id => ({ id, dx, dy })), cards)] : []),
  ], `nudge:${canvasIdsOf(studio.selection.value).nodes.sort().join()}`)
  if (moved) emit('announce', 'Moved selection.')
}

useShortcut({ ...shortcut('studio.nudge-left'), when: canNudge, handler: event => nudgeSelection(event, -10, 0) })
useShortcut({ ...shortcut('studio.nudge-right'), when: canNudge, handler: event => nudgeSelection(event, 10, 0) })
useShortcut({ ...shortcut('studio.nudge-up'), when: canNudge, handler: event => nudgeSelection(event, 0, -10) })
useShortcut({ ...shortcut('studio.nudge-down'), when: canNudge, handler: event => nudgeSelection(event, 0, 10) })

function besideShortcut(id: 'studio.add-left' | 'studio.add-right' | 'studio.add-up' | 'studio.add-down', dx: -1 | 0 | 1, dy: -1 | 0 | 1): void {
  useShortcut({ ...shortcut(id), when: canNudge, handler: (event) => {
    event.stopPropagation()
    addBeside(dx, dy)
  } })
}
besideShortcut('studio.add-left', -1, 0)
besideShortcut('studio.add-right', 1, 0)
besideShortcut('studio.add-up', 0, -1)
besideShortcut('studio.add-down', 0, 1)

/** Whether the flow has started, which `flow` alone does not tell a watcher. */
const started = shallowRef(false)
const { width: measuredWidth, height: paneHeight } = useElementSize(root)
// While a panel beside the canvas slides, the canvas is laid out for the width it will have.
const paneWidth = computed(() => (measuredWidth.value === 0 ? 0 : props.settledWidth || measuredWidth.value))
/** How the view follows the pane as a panel beside it opens or closes. */
const alongside = (): ViewportMove => ({ duration: motion.reduced.value ? 0 : 260 })

/** The view before the pane narrowed, to go back to if nobody has moved it since. */
let beforeNarrow: { from: View, to: View } | undefined

/**
 * Opening the sidebar takes the right part of the pane. Content that was in full view stays in
 * full view: it moves left just far enough, or is fitted when the pane has become too narrow.
 * When the pane widens again, the earlier view comes back.
 */
watch(paneWidth, (width, before) => {
  if (!flow || pageEmpty.value || !before || !width) return
  const view = restingView()
  if (width > before) {
    if (beforeNarrow && sameView(beforeNarrow.to, view)) void glide(beforeNarrow.from, alongside())
    beforeNarrow = undefined
    return
  }
  const content = contentBox()
  if (!content) return
  const left = content.x * view.zoom + view.x
  const right = left + content.width * view.zoom
  const insets = chromeInsets()
  if (left < 0 || right > before || right <= width - insets.right) return
  if (right - left <= width - insets.left - insets.right) {
    const to = { ...view, x: view.x - (right - (width - insets.right)) }
    beforeNarrow = { from: beforeNarrow?.from ?? view, to }
    void glide(to, alongside())
    return
  }
  const from = beforeNarrow?.from ?? view
  void fitClear(undefined, alongside())
  beforeNarrow = { from, to: restingView() }
})

/** The view before a drawer covered part of the canvas, to go back to if nobody has moved it since. */
let beforeCover: { from: View, to: View } | undefined

// A drawer lies over the canvas, so what it is about moves into the part that stays in view.
watch(() => props.covered, (covered) => {
  if (!flow || pageEmpty.value) return
  if (!covered) {
    if (beforeCover && sameView(beforeCover.to, restingView())) void glide(beforeCover.from, alongside())
    beforeCover = undefined
    return
  }
  const chrome = chromeInsets()
  const selected = spanOf(selectedItems().flatMap(item => areaOf(item) ?? []))
  const from = beforeCover?.from ?? restingView()
  const to = reveal([], selected ?? contentBox(), alongside(), { ...chrome, right: Math.max(chrome.right, (covered.right ?? 0) + 16), bottom: Math.max(covered.bottom ? 0 : chrome.bottom, (covered.bottom ?? 0) + 16) })
  beforeCover = to && { from, to }
})

/** Whether the open page shows nothing yet. */
const pageEmpty = computed(() => pageItems().length + closed.value.length === 0)

// An empty page already has its viewport. Fit only what is there when the canvas opens. The fit takes
// its sizes from the document, so it waits for the flow and the size of the pane and not for the cards.
let fitted = pageEmpty.value
/** Closed groups are as small as their cards only once the code for them is there. */
const measuring = computed(() => {
  const { collapsed, groups = [] } = studio.page.value?.layout ?? {}
  return !board.value.folding && props.board.failed.value.length === 0 && (collapsed === true || groups.some(g => g.collapsed))
})

function fitFirst(): void {
  if (fitted || !started.value || paneWidth.value === 0 || paneHeight.value === 0 || measuring.value) return
  fitted = true
  if (pageEmpty.value) return
  requestAnimationFrame(() => fitClear())
}
watch([started, paneWidth, paneHeight, measuring], fitFirst)

// The panel that asked may close or change its size with the edit, which moves the clear area.
watch(studio.fitRequests, async () => {
  await nextTick()
  requestAnimationFrame(() => fitClear())
})

// The project bar's zoom control and the canvas (wheel, pinch) both change the zoom level. While a
// zoom requested by the control animates, the flow reports each intermediate viewport; writing those
// back would restart the animation from the intermediate level and stop it a step short, so they
// are ignored until it settles. The control's level is a whole percentage, so a level it only shows
// is within half a percent of the canvas's and moves nothing; that would end an animation of the view.
const shownZoom = (value: number) => Math.round(value * 100) / 100
let zoomingTo: number | null = null
watch(zoom, (value) => {
  if (!flow || shownZoom(flow.getViewport().zoom) === value) return
  zoomingTo = value
  goal = undefined
  void flow.zoomTo(value, { duration: motion.reduced.value ? 0 : 120 }).finally(() => {
    if (zoomingTo === value) zoomingTo = null
  })
})

function onViewportChange(next: { x: number, y: number, zoom: number }): void {
  viewport.value = next
  if (zoomingTo !== null) return
  // Not compared with the model first: it still holds the level before an earlier change of the same
  // moment, so a return to that level would go unreported and the control would ask for the other one.
  zoom.value = shownZoom(next.zoom)
}

watch(studio.reveal, async (request) => {
  if (request) beforeCover = undefined
  // What is asked for can be inside a closed group, which opens for it.
  const holder = request && studio.editable.value ? shownIds(request.items.map(endNodeId)).find(isClosed) : undefined
  if (holder && await fold(holder.slice(GROUP_NODE_PREFIX.length), false, { stay: true })) return
  const box = request && spanOf(request.items.flatMap(item => areaOf(item) ?? []))
  if (!box || !flow) return
  const scale = Math.max(restingView().zoom, 0.8)
  void glide({ x: paneWidth.value / 2 - (box.x + box.width / 2) * scale, y: paneHeight.value / 2 - (box.y + box.height / 2) * scale, zoom: scale }, { duration: motion.reduced.value ? 0 : 200 })
})

/** Whether the whole project is still empty: only then does the canvas say how to begin. */
const empty = computed(() => pageEmpty.value && doc.value.nodes.length + doc.value.design.delivery.services.length + doc.value.design.delivery.pipeline.stages.length === 0
  && doc.value.pages.every(page => page.annotations.length === 0))

/** The flow's pan and zoom, mirrored for what is drawn over the canvas in pane pixels. */
const viewport = shallowRef({ x: 0, y: 0, zoom: 1 })

/** The context menu of the selection, opened by a right-click or the context-menu key on an item. */
const menu = shallowRef<{ x: number, y: number } | null>(null)
/** A key combination as the menu shows it: ⌘D on Apple platforms, Ctrl+D elsewhere. */
const keyLabel = (keys: string) => formatKeys(keys).join(isApplePlatform() ? '' : '+')

function openMenu(event: MouseEvent | TouchEvent): void {
  if (props.panMode || drawTool.value || !root.value) return
  event.preventDefault()
  menu.value = 'clientX' in event ? panePoint(event) : { x: 0, y: 0 }
}

function onNodeContextMenu({ event, node }: NodeMouseEvent): void {
  // A right-click on one of several selected items is about all of them.
  if (!props.panMode && !drawTool.value && !canvasIdsOf(studio.selection.value).nodes.includes(node.id)) studio.select(selectionOf([node.id]))
  openMenu(event)
}

/** The menu has closed: it goes where the action sends it, or back to the item. */
function onMenuClosed(action?: SelectionAction): void {
  menu.value = null
  if (action) emit('action', action)
  else cardElement(canvasIdsOf(studio.selection.value).nodes[0] ?? '')?.focus()
}

const TOOL_HINT: Record<DrawTool, string> = {
  rectangle: 'Drag to draw a box, or click for one of the usual size. Then type its text.',
  ellipse: 'Drag to draw an oval, or click for one of the usual size. Then type its text.',
  diamond: 'Drag to draw a diamond, or click for one of the usual size. Then type its text.',
  arrow: 'Drag from one item to another, or click the start and then the end.',
  line: 'Drag to draw a line, or click the start and then the end.',
  draw: 'Draw with the pen. Hold still before you lift it for a clean box, oval, diamond, line or arrow. Press S when you are done.',
  text: 'Click where the text goes.',
  note: 'Click where the note goes.',
  frame: 'Drag around items to group them.',
  eraser: 'Drag over what you want to delete. Press S when you are done.',
}

const CLEAN_WORD: Record<PenShape['shape'], string> = { rectangle: 'box', ellipse: 'oval', diamond: 'diamond', line: 'line', arrow: 'arrow' }

/** One line on what the next press does. Empty when there is nothing to say. */
const hint = computed(() => {
  if (!studio.editable.value) return ''
  if (props.panMode) return 'Drag to move around the canvas. Press S to select again.'
  if (armed.value) {
    const label = board.value.addLabel(armed.value)
    return phone.value ? `Tap where the ${label} goes.` : `Click where the ${label} goes, or press Enter for the centre of the view. Escape cancels.`
  }
  if (drawing.value?.open) return 'Click where it ends. Escape cancels.'
  if (drawing.value?.clean) return `Let go for a clean ${CLEAN_WORD[drawing.value.clean.shape.shape]}, or move on to keep your own line.`
  if (drawTool.value) return TOOL_HINT[drawTool.value]
  if (altHeld.value && dragged.value.length > 0) return 'Let go to leave a copy here.'
  if (bin.value?.near) return 'Let go to delete.'
  if (dragged.value.length > 0) return `Hold ${isApplePlatform() ? '⌥' : 'Alt'} to make a copy, or ${isApplePlatform() ? '⌘' : 'Ctrl'} to move freely.`
  return ''
})

/** Where new things go when no place is given: under the pointer, or the middle of the view. */
function pastePoint(): { x: number, y: number } | undefined {
  const rect = root.value?.getBoundingClientRect()
  if (!flow || !rect) return undefined
  const at = lastPointer ?? { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 }
  return toFlow(panePoint(at))
}

/** Whether items are being dragged; on a phone, what covers the canvas makes way for them. */
const carrying = computed(() => dragged.value.length > 0)

defineExpose({ carrying, add, arm, armed, placeArmed, drawInView, placeExisting, openSearch, startRename, renameGroup: requestGroupRename, editText, cancelPending, convert, pastePoint, reveal, join, hint, foldSelection, fitView: () => void fitClear(undefined, { duration: motion.reduced.value ? 0 : 200 }) })
</script>

<template>
  <div
    ref="root"
    class="studio-canvas relative size-full overflow-hidden"
    :data-tool="canvasTool"
    :data-sweeping="sweeping || undefined"
    :data-binning="bin?.near || undefined"
    :style="{ '--controls-height': `${controlsHeight}px` }"
    @keydown.capture="onKeydown"
    @scroll.capture="onScroll"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <!-- Under the canvas, so an item covers its own place until it is moved away. -->
    <div
      v-for="item in leftBehind"
      :key="item.id"
      aria-hidden="true"
      class="left-behind pointer-events-none absolute rounded-lg"
      :class="altHeld ? 'border border-dashed border-line-strong' : 'bg-text/5'"
      :style="item.style"
    />
    <!-- Scrolling moves the canvas as far as the wheel or the fingers do, as on a page; a pinch, or
         scrolling with ⌘ or Ctrl held, zooms at the pointer. -->
    <VueFlow
      v-model:nodes="flowNodes"
      v-model:edges="flowEdges"
      :node-types="nodeTypes"
      :edge-types="edgeTypes"
      :connection-mode="ConnectionMode.Loose"
      :is-valid-connection="isValidConnection"
      :nodes-draggable="studio.editable.value && !props.panMode && !drawTool"
      :nodes-connectable="studio.editable.value && !props.panMode"
      :edges-reconnectable="studio.editable.value && !props.panMode"
      :elements-selectable="!props.panMode"
      :elevate-nodes-on-select="false"
      :pan-on-drag="props.panMode ? true : PAN_BUTTONS"
      :selection-on-drag="!props.panMode && !drawTool"
      :selection-key-code="null"
      :multi-selection-key-code="MULTI_SELECT_KEYS"
      pan-on-scroll
      :pan-on-scroll-speed="1"
      :zoom-on-double-click="false"
      :delete-key-code="null"
      :min-zoom="MIN_ZOOM"
      :max-zoom="2"
      :snap-to-grid="!freeDrag"
      :snap-grid="[10, 10]"
      color-mode="light"
      attribution-position="bottom-right"
      role="region"
      aria-label="Canvas"
      @init="onInit"
      @selection-change="onSelectionChange"
      @selection-start="sweeping = true"
      @selection-end="onSelectionEnd"
      @node-double-click="onNodeDoubleClick"
      @edge-double-click="onEdgeDoubleClick"
      @move-start="onMoveStart"
      @node-drag="onNodeDrag"
      @node-drag-stop="onDragStop"
      @node-context-menu="onNodeContextMenu"
      @selection-context-menu="openMenu($event.event)"
      @connect-start="onConnectStart"
      @connect="onConnect"
      @connect-end="onConnectEnd"
      @reconnect-start="onReconnectStart"
      @reconnect="onReconnect"
      @reconnect-end="onReconnectEnd"
      @viewport-change="onViewportChange"
    >
      <MiniMap
        v-if="props.minimap && !pageEmpty"
        pannable
        zoomable
        :node-color="'var(--color-elevated)'"
        :node-stroke-color="'var(--color-control-border)'"
        mask-color="rgb(245 247 242 / 0.8)"
        aria-label="Minimap"
        class="studio-minimap"
      />
    </VueFlow>
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div
        ref="foldLayer"
        data-fold-layer
        class="absolute top-0 left-0 origin-top-left"
        :style="{ transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})` }"
      />
    </div>
    <div
      v-if="guides.x !== undefined"
      aria-hidden="true"
      class="snap-guide pointer-events-none absolute inset-y-0 z-1 border-l border-dashed border-mint"
      :style="{ left: `${guides.x}px` }"
    />
    <div
      v-if="guides.y !== undefined"
      aria-hidden="true"
      class="snap-guide pointer-events-none absolute inset-x-0 z-1 border-t border-dashed border-mint"
      :style="{ top: `${guides.y}px` }"
    />
    <DropBin
      v-if="bin"
      v-bind="bin"
    />
    <div
      v-if="drawingBox && drawing"
      aria-hidden="true"
      class="pointer-events-none absolute z-5 border-2 border-dashed border-mint"
      :class="[drawing.tool === 'ellipse' ? 'rounded-[50%]' : 'rounded-md', drawing.tool === 'frame' ? 'bg-mint/5' : '']"
      :style="drawingBox"
      data-testid="drawing-preview"
    />
    <svg
      v-if="drawing && (strokePath || isLineTool(drawing.tool))"
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 z-5 size-full"
    >
      <path
        v-if="strokePath"
        :d="strokePath"
        fill="none"
        :class="drawing.clean ? 'stroke-mint' : 'stroke-text'"
        :stroke-width="2 * viewport.zoom"
        :data-testid="drawing.clean ? 'clean-shape' : undefined"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <line
        v-else
        :x1="drawing.start.x"
        :y1="drawing.start.y"
        :x2="drawing.end.x"
        :y2="drawing.end.y"
        class="stroke-mint"
        stroke-width="2"
        stroke-dasharray="6 4"
      />
    </svg>
    <!-- What an arrow end will attach to: the target outlined, with its connection points. -->
    <div
      v-if="attachOutline"
      aria-hidden="true"
      class="attach-outline pointer-events-none absolute z-5 border-2 border-mint"
      :class="attachOutline.round ? 'rounded-[50%]' : 'rounded-lg'"
      :style="attachOutline.style"
      data-testid="attach-target"
    />
    <template v-if="attachOutline">
      <span
        v-for="point in attachOutline.points"
        :key="point.side"
        aria-hidden="true"
        class="connection-point pointer-events-none absolute z-5"
        :style="{ left: `${point.x}px`, top: `${point.y}px` }"
      />
    </template>
    <!-- The connection points of a selected shape or open group: pull one out to draw an arrow attached to it.
         The connect dialog is the keyboard way. -->
    <span
      v-for="point in shapeConnectors"
      :key="point.side"
      aria-hidden="true"
      class="connection-point connection-point-live absolute z-6"
      :style="{ left: `${point.x}px`, top: `${point.y}px` }"
      :data-arrow-from="connectorOwner && endNodeId(connectorOwner)"
      :data-testid="`connector-${point.side}`"
      title="Drag to draw an arrow from here"
    />
    <!-- A selected arrow's ends: drag one onto a component or shape to attach it, or off to free it. -->
    <span
      v-for="handle in arrowHandles"
      :key="handle.side"
      aria-hidden="true"
      class="arrow-end-handle absolute z-6"
      :class="{ attached: handle.attached }"
      :style="{ left: `${handle.x}px`, top: `${handle.y}px` }"
      :data-arrow-end="handle.side"
      :data-testid="`arrow-${handle.side}`"
      :title="handle.attached ? 'Drag to move or detach this end' : 'Drag onto an item to attach'"
    />
    <Button
      v-if="groupHintStyle"
      variant="outline"
      size="sm"
      class="absolute z-6 -translate-x-1/2 float-surface"
      :style="groupHintStyle"
      data-testid="group-hint"
      @click="groupHint = false; emit('action', 'group')"
    >
      <Group aria-hidden="true" /> Group <span class="text-text-muted">{{ keyLabel('mod+g') }}</span>
    </Button>
    <CanvasMenu
      v-if="menu"
      :at="menu"
      @close="onMenuClosed"
    />
    <CanvasNameField
      v-if="renaming"
      :key="cardId(renaming.card)"
      :card="renaming.card"
      :name="renaming.name"
      :box="renaming.box"
      @rename="onRename"
      @close="endRename"
    />
    <AddSearchPopover
      v-if="search"
      :at="search"
      :pane="{ width: paneWidth, height: paneHeight }"
      :source="search.source"
      :into="search.into"
      :boxes="search.boxes?.length"
      :typed="searchTyped"
      @choose="chooseFromSearch"
      @choose-existing="chooseExisting"
      @close="closeSearch"
    />
    <div
      v-if="ghostStyle && armed"
      class="pointer-events-none absolute top-0 left-0 z-5 grid place-items-center rounded-lg border-2 border-dashed border-mint bg-panel/80 text-xs font-semibold text-text"
      :style="ghostStyle"
      aria-hidden="true"
      data-testid="placement-ghost"
    >
      {{ board.addLabel(armed) }}
    </div>
    <!-- The welcome steps aside as soon as something is being chosen, placed or drawn. -->
    <CanvasWelcome
      v-if="empty && studio.editable.value && !search && !armed && !drawTool"
      :compact="phone"
    />
    <div
      v-else-if="empty && !studio.editable.value"
      class="pointer-events-none absolute inset-0 grid place-items-center"
      data-testid="canvas-empty"
    >
      <p class="text-sm text-text-muted">
        This canvas is empty.
      </p>
    </div>
  </div>
</template>

<style scoped>
/* The card a dragged step would be added to, or the frame a dragged card would join. */
.studio-canvas :deep(.vue-flow__node[data-drop-target]) {
  border-radius: 0.75rem;
  outline: 2px solid var(--color-mint);
  outline-offset: 3px;
  animation: joins var(--cascade-duration-base) var(--cascade-ease-out);
}
@keyframes joins {
  from {
    outline-color: transparent;
    outline-offset: 10px;
  }
}

.studio-canvas :deep(.vue-flow) {
  --xy-selection-background-color: color-mix(in srgb, var(--color-mint) 7%, transparent);
  --xy-selection-border: 1px solid color-mix(in srgb, var(--color-mint) 45%, transparent);
  background: transparent;
  /* A held finger selects (long-press) rather than opening the browser's callout or text selection. */
  -webkit-touch-callout: none;
  user-select: none;
}

/*
 * Drag motion: the card being moved lifts (slightly larger, deeper shadow) and settles back with an
 * eased drop. The node itself follows the pointer with no transition, so only its content animates.
 * The duration tokens are 0 with reduced motion, so the lift then applies and clears at once.
 */
.studio-canvas :deep(.vue-flow__node > *) {
  transition:
    transform var(--cascade-duration-base) var(--cascade-ease-out),
    box-shadow var(--cascade-duration-base) var(--cascade-ease-out),
    rotate var(--cascade-duration-fast) linear,
    scale var(--cascade-duration-base) var(--cascade-ease-out),
    opacity var(--cascade-duration-fast) var(--cascade-ease-out);
}
.studio-canvas :deep(.vue-flow__node.dragging > .arch-node),
.studio-canvas :deep(.vue-flow__node.dragging > .annotation:not([data-shape='arrow'], [data-shape='draw'])) {
  transform: scale(1.02);
  box-shadow: 0 12px 28px -8px rgb(20 38 28 / 0.28);
}
/* It leans with the movement (see studio/canvasMotion.ts), and shrinks over the bin. */
.studio-canvas :deep(.vue-flow__node.dragging > :is(.card-node, .annotation:not([data-shape='arrow'], [data-shape='draw']))) {
  rotate: var(--lean, 0deg);
}
.studio-canvas[data-binning] :deep(.vue-flow__node.dragging > *) {
  transform-origin: var(--held-at, center);
  scale: 0.6;
  opacity: 0.8;
}
/* An item the selection box catches answers with a small nudge. */
.studio-canvas[data-sweeping] :deep(.vue-flow__node.selected > :is(.card-node, .annotation)) {
  animation: caught 260ms var(--cascade-ease-out);
}
@keyframes caught {
  45% {
    scale: 1.03;
    rotate: -0.7deg;
  }
}
/* The place an item was taken from. */
.left-behind {
  animation: snap-in var(--cascade-duration-base) var(--cascade-ease-out);
}

/* A dragged card is over the others; a shape keeps its layer, so a backdrop does not hide the cards on it. */
.studio-canvas :deep(.vue-flow__node-arch.dragging) {
  z-index: 1000 !important;
}

/* What the eraser has passed over goes when the pointer is released. */
.studio-canvas :deep([data-erasing]) {
  opacity: 0.25;
}

/* Alignment guides fade in as a drag snaps to a neighbour's edge or centre. */
.snap-guide {
  animation: snap-in var(--cascade-duration-fast) var(--cascade-ease-out);
}
@keyframes snap-in {
  from {
    opacity: 0;
  }
}

/*
 * Connection points and arrow end handles: small round targets centred on their point. The
 * visible dot stays small; the ::before ring widens the pointer target to 24 px, and to 44 px
 * on touch screens.
 */
.connection-point,
.arrow-end-handle {
  width: 10px;
  height: 10px;
  margin: -5px 0 0 -5px;
  border-radius: 9999px;
  border: 2px solid var(--color-mint);
  background: var(--color-panel);
}

.connection-point-live,
.arrow-end-handle {
  cursor: crosshair;
  touch-action: none;
  transition: transform var(--cascade-duration-fast) var(--cascade-ease-out);
}

.connection-point-live::before,
.arrow-end-handle::before {
  content: '';
  position: absolute;
  inset: -7px;
  border-radius: 9999px;
}

/*
 * On touch screens a group frame takes no touches except on its name (and the rename field and
 * page link), so a finger dragging inside the frame pans the canvas; dragging the name moves the
 * group, because the touch bubbles to the frame's drag listener. The library sets the node's
 * pointer-events inline, hence !important.
 */
@media (pointer: coarse) {
  .studio-canvas :deep(.vue-flow__node-archGroup) {
    pointer-events: none !important;
  }
  .studio-canvas :deep(.vue-flow__node-archGroup :is(.group-drag-handle, input, button)) {
    pointer-events: auto;
  }
}

@media (pointer: coarse) {
  .connection-point-live::before,
  .arrow-end-handle::before {
    inset: -17px;
  }
}

.connection-point-live:hover,
.arrow-end-handle:hover {
  transform: scale(1.3);
}

.arrow-end-handle.attached {
  background: var(--color-mint);
}

/* A line's box only frames it; its stroke takes the pointer (see AnnotationNode). */
.studio-canvas :deep(.vue-flow__node.annotation-arrow) {
  pointer-events: none;
}

/*
 * The pointer says what a press on the canvas will do:
 * - a shape, frame or line is drawn by dragging: a crosshair, over cards as well;
 * - text and notes go where they are clicked: the text cursor and a crosshair;
 * - an armed item is placed with a click: the copy pointer (an arrow with a plus);
 * - Hand drags the view: an open hand, closed while dragging.
 * The library draws the pane's pointer on its `::before` overlay, so the rules cover that too.
 * Resize handles set their own pointers, which win over these inherited ones.
 */
.studio-canvas[data-tool="select"] :deep(.vue-flow__pane),
.studio-canvas[data-tool="select"] :deep(.vue-flow__pane::before) {
  cursor: default;
}

.studio-canvas:not([data-tool="select"], [data-tool="pan"]) :deep(.vue-flow__pane),
.studio-canvas:not([data-tool="select"], [data-tool="pan"]) :deep(.vue-flow__pane::before),
.studio-canvas:not([data-tool="select"], [data-tool="pan"]) :deep(.vue-flow__node) {
  cursor: crosshair;
}

.studio-canvas[data-tool="text"] :deep(.vue-flow__pane),
.studio-canvas[data-tool="text"] :deep(.vue-flow__pane::before),
.studio-canvas[data-tool="text"] :deep(.vue-flow__node) {
  cursor: text;
}

.studio-canvas[data-tool="place"] :deep(.vue-flow__pane),
.studio-canvas[data-tool="place"] :deep(.vue-flow__pane::before),
.studio-canvas[data-tool="place"] :deep(.vue-flow__node) {
  cursor: copy;
}

.studio-canvas[data-tool="pan"] :deep(.vue-flow__pane),
.studio-canvas[data-tool="pan"] :deep(.vue-flow__pane::before),
.studio-canvas[data-tool="pan"] :deep(.vue-flow__node) {
  cursor: grab;
}

.studio-canvas[data-tool="pan"] :deep(.vue-flow__pane.dragging),
.studio-canvas[data-tool="pan"] :deep(.vue-flow__pane.dragging::before) {
  cursor: grabbing;
}

/* The cursor is inherited: the inline text editor of a shape or note keeps the text cursor. */
.studio-canvas :deep(.vue-flow__node textarea) {
  cursor: text;
}

.studio-canvas :deep(.vue-flow__node-arch),
.studio-canvas :deep(.vue-flow__node-closedGroup),
.studio-canvas :deep(.vue-flow__node-archGroup) {
  border-radius: 0.5rem;
}

.studio-canvas :deep(.vue-flow__node:focus-visible) {
  outline: 2px solid var(--color-focus);
  outline-offset: 4px;
}

.studio-canvas :deep(.vue-flow__edge:focus-visible .vue-flow__edge-path) {
  stroke: var(--color-mint);
}

/*
 * The attribution sits in the bottom-right corner, just above the controls there, whose height is
 * `--controls-height`, in the wide canvas layout. On a phone the bottom edge holds the tool row
 * and the bottom bar, so it stays at the canvas's top right, under the plain header bar.
 */
.studio-canvas :deep(.vue-flow__attribution) {
  top: 0;
  bottom: auto;
}

@media (min-width: 640px) and (min-height: 500px) {
  .studio-canvas :deep(.vue-flow__attribution) {
    top: auto;
    bottom: var(--controls-height);
    right: 1rem;
  }
}

/* Leave the attribution reachable below the floating canvas controls, in text that meets 4.5:1. */
.studio-canvas :deep(.vue-flow__attribution a) {
  display: inline-flex;
  min-height: 24px;
  align-items: center;
  color: var(--color-text-muted);
}

/* Compact, so it hides as little of the architecture as possible; the SVG scales to its viewBox. */
.studio-minimap :deep(.vue-flow__minimap-svg) {
  width: 10rem;
  height: 7rem;
}

.studio-minimap {
  /* Above the controls along the bottom, and the attribution. */
  margin-bottom: calc(var(--controls-height) + 1.75rem);
  background: var(--color-panel);
  border: 1px solid var(--color-line);
  border-radius: 0.5rem;
}
</style>
