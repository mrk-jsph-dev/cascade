// The picture on the home page: one small system at three moments, as the canvas shows it. First
// plain boxes and arrows, then the same boxes with a type, then with what they must do. It is a
// fixed illustration; nothing in it is a project, and nothing is stored.

export type ExampleIcon = 'web' | 'service' | 'database' | 'cloud' | 'deploy'

interface Place { x: number, y: number }
export interface ExampleBox {
  id: string
  /** What is written in the box before it has a type, and its name afterwards. */
  name: string
  /** Its type. A box without one stays a plain box. */
  type?: { label: string, icon: ExampleIcon, tone: 'neutral' | 'compute' | 'storage' | 'messaging' }
  /** What it must do. */
  requirement?: string
  wide: Place
  narrow: Place
}

export interface ExampleLine {
  id: string
  from: string
  to: string
  /** What the arrow means once both ends have a type. */
  meaning?: string
  dashed?: boolean
  /** Where it runs and where its label sits, for each arrangement. */
  wide: { path: string, label: Place }
  narrow: { path: string, label: Place }
}

export const EXAMPLE_STEPS = [
  { id: 'draw', label: 'Draw', text: 'Boxes, arrows and notes. Nothing needs a type.' },
  { id: 'type', label: 'Say what things are', text: 'The same boxes, now with a type. Payments is still undecided, and that is fine.' },
  { id: 'require', label: 'Add what they must do', text: 'Requirements sit on the parts they are about, and go into the plan.' },
] as const
export type ExampleStep = typeof EXAMPLE_STEPS[number]['id']

export const EXAMPLE_SIZE = {
  wide: { width: 800, height: 560, box: { width: 180, height: 68 } },
  narrow: { width: 344, height: 336, box: { width: 156, height: 56 } },
} as const
export type ExampleLayout = keyof typeof EXAMPLE_SIZE

export const EXAMPLE_NOTE = { text: ['Which payment', 'provider?'], wide: { x: 612, y: 150 }, narrow: { x: 182, y: 6 } } as const

export const EXAMPLE_BOXES: readonly ExampleBox[] = [
  { id: 'web', name: 'Web shop', type: { label: 'Web app', icon: 'web', tone: 'neutral' }, requirement: 'Security: Customers sign in', wide: { x: 24, y: 40 }, narrow: { x: 6, y: 6 } },
  { id: 'orders', name: 'Orders', type: { label: 'Service', icon: 'service', tone: 'compute' }, requirement: 'Reliability: Take orders at all times', wide: { x: 310, y: 40 }, narrow: { x: 6, y: 92 } },
  { id: 'payments', name: 'Payments', wide: { x: 596, y: 40 }, narrow: { x: 182, y: 92 } },
  { id: 'data', name: 'Order data', type: { label: 'Database', icon: 'database', tone: 'storage' }, requirement: 'Reliability: Back up every day', wide: { x: 420, y: 280 }, narrow: { x: 182, y: 186 } },
  { id: 'hosting', name: 'Container Apps', type: { label: 'Cloud service', icon: 'cloud', tone: 'storage' }, wide: { x: 200, y: 280 }, narrow: { x: 6, y: 186 } },
  { id: 'deploy', name: 'Deploy', type: { label: 'Pipeline stage', icon: 'deploy', tone: 'messaging' }, wide: { x: 200, y: 450 }, narrow: { x: 6, y: 274 } },
]

export const EXAMPLE_LINES: readonly ExampleLine[] = [
  { id: 'web-orders', from: 'web', to: 'orders', meaning: 'Uses', wide: { path: 'M204 74H308', label: { x: 254, y: 74 } }, narrow: { path: 'M84 62V90', label: { x: 84, y: 74 } } },
  { id: 'orders-payments', from: 'orders', to: 'payments', wide: { path: 'M490 74H594', label: { x: 540, y: 74 } }, narrow: { path: 'M162 120H180', label: { x: 171, y: 120 } } },
  { id: 'orders-data', from: 'orders', to: 'data', meaning: 'SQL', wide: { path: 'M446 108V220H510V278', label: { x: 446, y: 184 } }, narrow: { path: 'M124 148V167H260V184', label: { x: 196, y: 167 } } },
  { id: 'orders-hosting', from: 'orders', to: 'hosting', meaning: 'Runs on', dashed: true, wide: { path: 'M354 108V220H290V278', label: { x: 354, y: 184 } }, narrow: { path: 'M60 148V184', label: { x: 60, y: 165 } } },
  { id: 'deploy-hosting', from: 'deploy', to: 'hosting', wide: { path: 'M290 450V350', label: { x: 290, y: 400 } }, narrow: { path: 'M84 274V244', label: { x: 84, y: 258 } } },
]

const nameOf = (id: string) => EXAMPLE_BOXES.find(box => box.id === id)!.name

/** The picture in words, for people who do not see it. */
export function describeExample(step: ExampleStep): string {
  const boxes = EXAMPLE_BOXES.map((box) => {
    const type = step !== 'draw' && box.type ? ` (${box.type.label})` : ''
    const must = step === 'require' && box.requirement ? `, ${box.requirement}` : ''
    return `${box.name}${type}${must}`
  })
  const lines = EXAMPLE_LINES.map(line => `${nameOf(line.from)} to ${nameOf(line.to)}${step !== 'draw' && line.meaning ? ` (${line.meaning})` : ''}`)
  return `Example drawing. Boxes: ${boxes.join('; ')}. Arrows: ${lines.join('; ')}. A note asks: ${EXAMPLE_NOTE.text.join(' ')}`
}
