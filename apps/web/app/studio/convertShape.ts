// Turning boxes the user drew into parts of the system: a component, a cloud service or a pipeline
// stage. The new card takes the box's place, size, text and color, and its arrows stay. An arrow
// whose two ends are both cards by then gets the meaning the same arrow would have if it were
// drawn now; one that would be refused, or would undo an earlier choice, stays a plain arrow.
import { createId } from '@cascade/model'
import type { Annotation, ArrowEnd, CascadeDocument, LabelStyle } from '@cascade/model'
import { withArrowEnds } from './arrowRouting'
import type { CanvasCards } from './canvasCards'
import { cardKey, MIN_CARD, placeCards, regroup, type CardRef } from './cards'
import type { Command, IdSource } from './commands'
import { findEdge, NAME_MAX_LENGTH, pageOf, replacePage } from './documentEdits'
import { addAnnotation, isBox } from './pageCommands'
import { setDraftIntent, setUsesDescription } from './connectionCommands'
import { setCardColor, setCardLabelStyle } from './lookCommands'

/** Applies commands made one after another, each for the document the one before it left. */
class Steps {
  private readonly commands: Command[] = []
  constructor(public doc: CascadeDocument) {}

  run(command: Command): void {
    this.doc = command.apply(this.doc)
    this.commands.push(command)
  }

  /** Runs `command` unless the document refuses it. */
  attempt(command: Command): boolean {
    try {
      this.run(command)
      return true
    }
    catch {
      return false
    }
  }

  as(label: string): Command {
    return { label, apply: doc => this.commands.reduce((current, command) => command.apply(current), doc) }
  }
}

const oneLine = (text: string) => text.trim().replace(/\s+/g, ' ')

const edit = (pageId: string, update: (annotations: readonly Annotation[]) => Annotation[]): Command => ({
  label: 'Convert',
  apply: doc => replacePage(doc, pageId, page => ({ ...page, annotations: update(page.annotations) })),
})

/** Keeps words that the new item has no place for, as text beside it. */
function keepText(steps: Steps, pageId: string, text: string, at: { x: number, y: number }, newId: IdSource): void {
  if (text.trim() === '') return
  const width = 240
  const height = Math.max(24, Math.ceil(text.length / 30) * 20)
  steps.attempt(addAnnotation(pageId, { shape: 'text', x: at.x, y: at.y, width, height, text }, newId).command)
}

function labelStyleOf({ style }: Annotation): LabelStyle | undefined {
  if (!style) return undefined
  const { fontSize, fontFamily, bold, italic } = style
  const kept = Object.fromEntries(Object.entries({ fontSize, fontFamily, bold, italic }).filter(([, value]) => value !== undefined))
  return Object.keys(kept).length ? kept as LabelStyle : undefined
}

/** Gives the attached arrows of `page` whose ends are both cards their meaning, where they have one. */
function joinArrows(steps: Steps, cards: CanvasCards, pageId: string, arrowIds: readonly string[], newId: IdSource): number {
  let joined = 0
  for (const id of arrowIds) {
    const page = pageOf(steps.doc, pageId)
    const arrow = page.annotations.find(a => a.id === id)
    const { start, end } = arrow ?? {}
    if (!arrow || !start || !end || start.kind === 'shape' || end.kind === 'shape') continue
    const result = cards.connect(steps.doc, page, start, end)
    if (result.action !== 'connect' || result.confirm || result.selection.annotationIds?.length) continue
    if (!steps.attempt(result.command)) continue
    joined++
    steps.run(edit(pageId, annotations => annotations.filter(a => a.id !== id)))
    const text = oneLine(arrow.text)
    if (text === '') continue
    const edge = result.selection.edgeIds[0] === undefined ? undefined : findEdge(steps.doc, result.selection.edgeIds[0])
    const label = edge?.kind === 'draft'
      ? setDraftIntent(edge.id, text)
      : edge?.kind === 'uses'
        ? setUsesDescription(edge.id, text)
        : result.selection.connectionIds?.[0] ? cards.labelLine(result.selection.connectionIds[0], text) : undefined
    const [a, b] = [arrow.points![0]!, arrow.points!.at(-1)!]
    if (!label || !steps.attempt(label)) keepText(steps, pageId, arrow.text, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, newId)
  }
  return joined
}

export interface Conversion {
  command: Command
  cards: CardRef[]
  /** How many arrows became connections. */
  joined: number
}

/**
 * Turns the boxes `ids` of a page into what the palette value `value` adds, as one step. `value`
 * must be one that `cards` accepts.
 */
export function convertBoxes(doc: CascadeDocument, cards: CanvasCards, pageId: string, ids: readonly string[], value: string, newId: IdSource = createId): Conversion {
  const steps = new Steps(doc)
  const made = new Map<string, CardRef>()
  const boxes = pageOf(doc, pageId).annotations.filter(a => ids.includes(a.id) && isBox(a))
  for (const box of boxes) {
    const at = { x: box.x!, y: box.y! }
    const { command, card } = cards.add(value, at, pageOf(steps.doc, pageId))
    steps.run(command)
    const size = { width: Math.max(MIN_CARD.width, box.width!), height: Math.max(MIN_CARD.height, box.height!) }
    steps.run({
      label: 'Convert',
      apply: current => placeCards(current, pageId, [{ ...card, ...at, ...size, ...(box.layer === undefined ? {} : { layer: box.layer }) }]),
    })
    const text = oneLine(box.text)
    const name = text.slice(0, NAME_MAX_LENGTH).trimEnd()
    const named = name === '' || steps.attempt(cards.rename(card, name))
    if (box.groupId) steps.run({ label: 'Convert', apply: current => regroup(current, new Map([[cardKey(card), box.groupId]])) })
    if (box.color) steps.run(setCardColor([card], box.color))
    const style = labelStyleOf(box)
    if (style) steps.run(setCardLabelStyle([card], style))
    const kept = new Map<string, CardRef>([[box.id, card]])
    const moved = (end: ArrowEnd | undefined): ArrowEnd | undefined => {
      const to = end?.kind === 'shape' ? kept.get(end.id) : undefined
      return to ? { kind: to.kind, id: to.id } : end
    }
    steps.run(edit(pageId, annotations => annotations.flatMap((a) => {
      if (a.id === box.id) return []
      const touches = (end: ArrowEnd | undefined) => end?.kind === 'shape' && end.id === box.id
      return [touches(a.start) || touches(a.end) ? withArrowEnds(a, a.points ?? [], moved(a.start), moved(a.end)) : a]
    })))
    // A longer text, or a name another stage already has, is not lost.
    if (!named || text.length > name.length) keepText(steps, pageId, box.text, { x: at.x, y: at.y + size.height + 12 }, newId)
    made.set(box.id, card)
  }
  const touched = pageOf(doc, pageId).annotations
    .filter(a => a.shape === 'arrow' && [a.start, a.end].some(end => end?.kind === 'shape' && made.has(end.id)))
    .map(a => a.id)
  const joined = joinArrows(steps, cards, pageId, touched, newId)
  const label = `Make ${boxes.length === 1 ? 'the box' : `${boxes.length} boxes`} ${article(cards.addLabel(value))}`
  return { command: steps.as(label), cards: [...made.values()], joined }
}

const article = (label: string) => `${/^[aeiou]/i.test(label) ? 'an' : 'a'} ${label}`
