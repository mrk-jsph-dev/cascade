// What can be put on a canvas, as one list. Nothing typed shows the few parts most systems have,
// then a line for each larger set that opens in place; typing searches every set at once. What is
// typed can always be used as it is, for a part no list has.
import type { CascadeDocument, Page, PipelineStage } from '@cascade/model'
import { ChevronDown, ChevronRight, PencilLine } from '@lucide/vue'
import type { Component } from 'vue'
import type { CatalogBundle, DeploymentTargetEntry } from '~/engine/catalog'
import { cardKey, placesOn, type CardKind, type CardRef } from './cards'
import { ownWords } from './cardText'
import { chosenCloud, searchServices, serviceEntry, serviceName, serviceSubtitle } from './cloudServices'
import { searchComponents } from './componentSearch'
import { STEP_DRAG_TYPE, PALETTE_DRAG_TYPE } from './canvasCards'
import { serviceGlyph, serviceValue } from './cloudPart'
import { pipelineLanguages } from './deliveryCommands'
import { STAGE_KIND_LABEL, TOOL_ACTIONS } from './deliveryLabels'
import { COMMON_KINDS } from './kindCatalog'
import { nodeIcon, NODE_KIND_INFO, NODE_KINDS, type NodeKindInfo } from './nodeKinds'
import { pipelineValue } from './pipelinePart'
import type { StageChoice } from './pipelineCommands'
import { exportedPractices, practiceGlyph, STAGE_ICON, stageSubtitle } from './pipelineStages'
import { kindName } from './projection'
import { stepFits } from './targetSwitch'

/** One line of the list: a part to add, a card the project already has, or a set to open. */
export interface CardChoice {
  key: string
  label: string
  detail?: string
  icon: Component
  /** The heading above it, on the first line of each section. */
  heading?: string
  /** What it adds (see `CanvasPart.accepts`). */
  value?: string
  existing?: CardRef
  /** The set it opens or closes. */
  opens?: string
  /** For a set: whether it is open. */
  expanded?: boolean
  /** What a drag of it carries: data by type. */
  drag?: Readonly<Record<string, string>>
}

type Item = Omit<CardChoice, 'heading'>

/** Steps that only a .NET project uses; the steps that take a tool are for the other languages. */
const DOTNET_ONLY = new Set(['setup-dotnet', 'dotnet-build', 'dotnet-test', 'dependency-audit'])

const STAGE_DETAIL: Record<PipelineStage['kind'], string> = {
  build: 'Gets the code and builds it.',
  test: 'Gets the code and runs its tests.',
  scan: 'Gets the code and checks its dependencies for known vulnerabilities.',
  deploy: 'Signs in to the chosen cloud and updates an environment.',
  custom: 'Starts empty.',
}

const wordsOf = (query: string) => query.trim().toLowerCase().split(/\s+/).filter(Boolean)
const matches = (words: readonly string[], ...text: Array<string | undefined>) => {
  const all = text.join(' ').toLowerCase()
  return words.every(word => all.includes(word))
}
const adds = (value: string, step = false): Pick<CardChoice, 'value' | 'drag'> =>
  ({ value, drag: { [PALETTE_DRAG_TYPE]: value, ...(step ? { [STEP_DRAG_TYPE]: value } : {}) } })

const componentItem = (info: NodeKindInfo): Item => ({ key: info.kind, ...adds(info.kind), label: info.label, detail: info.description, icon: info.icon })

const stageItem = (choice: StageChoice): Pick<CardChoice, 'value' | 'drag'> => adds(pipelineValue(choice), !('stage' in choice))

function serviceItems(target: DeploymentTargetEntry, query: string): Item[] {
  return searchServices(target, query).map(s => ({ key: `service:${s.id}`, ...adds(serviceValue({ mappingId: s.id })), label: s.label, detail: s.note, icon: serviceGlyph(s.icon) }))
}

function stageItems(catalog: CatalogBundle | null, words: readonly string[]): Item[] {
  // The steps of every other stage depend on the design's languages and cloud, which the catalog knows.
  return (Object.keys(STAGE_DETAIL) as PipelineStage['kind'][]).filter(kind => catalog || kind === 'custom')
    .map(stage => ({ key: `stage-${stage}`, ...stageItem({ stage }), label: `${STAGE_KIND_LABEL[stage]} stage`, detail: STAGE_DETAIL[stage], icon: STAGE_ICON[stage] }))
    .filter(item => matches(words, 'pipeline', item.label, item.detail))
}

/** The practices a pipeline can include, by group. For a stage, the groups with steps for its kind come first. */
export function stepSections(doc: CascadeDocument, catalog: CatalogBundle | null, query: string, stage?: PipelineStage): Array<{ heading: string, items: Item[] }> {
  if (!catalog) return []
  const words = wordsOf(query)
  const { targets } = catalog.providers
  const cloud = chosenCloud(doc, catalog)
  const exported = exportedPractices(doc, catalog)
  // The design's own languages first: a step of another one is seldom what is looked for.
  const languages = pipelineLanguages(doc, catalog)
  const later = (id: string) => (DOTNET_ONLY.has(id) ? !languages.includes('dotnet') : TOOL_ACTIONS.has(id) && languages.length > 0 && languages.every(l => l === 'dotnet'))
  const { groups, practices } = catalog.pipeline
  const forStage = (group: string) => practices.some(p => p.group === group && p.stageKind === stage?.kind)
  return [...groups].sort((a, b) => Number(forStage(b.id)) - Number(forStage(a.id))).map(group => ({
    heading: group.label,
    items: practices
      .filter(p => p.group === group.id && stepFits(p.id, cloud, targets) && matches(words, group.label, p.label, p.note))
      .sort((a, b) => Number(later(a.id)) - Number(later(b.id)))
      .map(p => ({
        key: `practice-${p.id}`,
        ...stageItem({ practice: p.id }),
        // The other .NET steps name .NET; this one needs it beside the check the other languages share.
        label: p.id === 'dependency-audit' ? `${p.label} (.NET)` : p.label,
        detail: exported && !exported.has(p.id) && p.takes !== 'environment' ? `${p.note} Not in the workflow file.` : p.note,
        icon: practiceGlyph(p.icon),
      })),
  }))
}

export const ownStep = (query: string): Item => ({
  key: 'own-step', ...stageItem({ other: ownWords(query) }), label: `Pipeline step “${ownWords(query)}”`, detail: 'In your own words. Cascade does not check it.', icon: PencilLine,
})

/** The cards the project has and `page` does not show. */
function elsewhere(doc: CascadeDocument, catalog: CatalogBundle | null, page: Page | undefined): Item[] {
  const shown = new Set(placesOn(page).map(cardKey))
  const item = (kind: CardKind, id: string, label: string, detail: string, icon: Component): Item => ({ key: `existing-${kind}-${id}`, existing: { kind, id }, label, detail, icon })
  const { services, pipeline } = doc.design.delivery
  return [
    ...doc.nodes.map(n => item('component', n.id, n.name, kindName(n), nodeIcon(n))),
    ...services.map(s => item('service', s.id, serviceName(doc, s, catalog), serviceSubtitle(doc, s, catalog), serviceGlyph(serviceEntry(catalog, s.mappingId)?.icon))),
    ...pipeline.stages.map(s => item('stage', s.id, s.name, stageSubtitle(doc, s), STAGE_ICON[s.kind])),
  ].filter(option => !shown.has(cardKey(option.existing!)))
}

export interface AddListInput {
  doc: CascadeDocument
  catalog: CatalogBundle | null
  page: Page | undefined
  query: string
  /** The sets that are open while nothing is typed. */
  open: ReadonlySet<string>
  /** Whether cards the project already has can be chosen. */
  existing?: boolean
  /** A stage that steps are added to. */
  into?: PipelineStage
  /** Leaves out single steps, which cannot say what a box is. */
  boxes?: boolean
  /** The catalog is on its way: what was typed may still match one of its entries. */
  loading?: boolean
}

/** The lines of the list. */
export function addChoices({ doc, catalog, page, query, open, existing, into, boxes, loading }: AddListInput): CardChoice[] {
  const lines: CardChoice[] = []
  const section = (heading: string | undefined, items: readonly Item[]) => {
    items.forEach((item, index) => lines.push(index === 0 && heading ? { ...item, heading } : item))
  }
  const words = wordsOf(query)
  const cloud = chosenCloud(doc, catalog)
  // One cloud per project: until it is chosen, the first service added chooses it. Running on one's
  // own machine is a target too, but has no services to add.
  const clouds = (cloud ? [cloud] : catalog?.providers.targets ?? []).filter(target => target.services?.length)

  if (words.length > 0) {
    if (into) for (const { heading, items } of stepSections(doc, catalog, query, into)) section(heading, items)
    section('Components', searchComponents(query).items.map(componentItem))
    const services = clouds.map(target => ({ heading: `${target.label} services`, items: serviceItems(target, query) }))
    const pipeline = { heading: 'Pipeline', items: [...stageItems(catalog, words), ...(boxes || into ? [] : stepSections(doc, catalog, query).flatMap(s => s.items))] }
    // "deploy" is a stage by name, and only in the description of a cloud service.
    const named = ({ items }: { items: Item[] }) => items.some(item => matches(words, item.label))
    for (const { heading, items } of named(pipeline) && !services.some(named) ? [pipeline, ...services] : [...services, pipeline]) section(heading, items)
    if (existing) section('Already in this project', elsewhere(doc, catalog, page).filter(o => matches(words, o.label, o.detail)).slice(0, 20))
    // Offered last, and only once everything it could be the name of is listed.
    if (!loading) section('Your own words', [
      { key: 'own-service', ...adds(serviceValue({ customService: ownWords(query) })), label: `Cloud service “${ownWords(query)}”`, detail: 'In your own words. Cascade does not check it.', icon: PencilLine },
      ...(boxes ? [] : [ownStep(query)]),
    ])
    return lines
  }

  /** A line that opens a set, followed by the set when it is open. */
  const set = (id: string, label: string, detail: string, content: () => void) => {
    const expanded = open.has(id)
    lines.push({ key: `set-${id}`, opens: id, expanded, label, detail, icon: expanded ? ChevronDown : ChevronRight })
    if (expanded) content()
  }
  if (into) for (const { heading, items } of stepSections(doc, catalog, '', into)) section(heading, items)
  section('Common parts', COMMON_KINDS.map(kind => componentItem(NODE_KIND_INFO[kind])))
  const more = NODE_KINDS.filter(info => !COMMON_KINDS.includes(info.kind))
  set('components', 'More components', `${more.slice(0, 3).map(info => info.label).join(', ')} and others`, () => section(undefined, more.map(componentItem)))
  if (cloud || clouds.length === 0) set('cloud', clouds.length ? `${clouds[0]!.label} services` : 'Cloud services', clouds.length ? 'What the system runs on' : 'Type the name of any service', () => section(undefined, clouds.flatMap(target => serviceItems(target, ''))))
  else for (const target of clouds) set(target.id, `${target.label} services`, 'The first one you add chooses this cloud', () => section(undefined, serviceItems(target, '')))
  set('pipeline', 'Pipeline stages', 'How changes are built, tested and deployed', () => section(undefined, stageItems(catalog, [])))
  if (!boxes && !into) set('steps', 'Pipeline steps', 'Each starts a stage of its own, or joins the one selected', () => {
    for (const { heading, items } of stepSections(doc, catalog, '')) section(heading, items)
  })
  const others = existing ? elsewhere(doc, catalog, page) : []
  if (others.length > 0) set('existing', 'Already in this project', 'On other pages, or not on any page', () => section(undefined, others.slice(0, 50)))
  return lines
}
