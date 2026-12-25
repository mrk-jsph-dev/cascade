// Types of the engine's comparison JSON. They mirror the C# records in Cascade.Planning.Comparison,
// serialized camel-case with string enums and null members omitted.

export type ChangeKind = 'added' | 'removed' | 'changed'

/** One difference inside a changed item. The texts are plain text and may contain designer text. */
export interface ValueChange {
  label: string
  change: ChangeKind
  before?: string
  after?: string
}

/** A component, connection, decision or other part of the design that differs. */
export interface ComparisonItem {
  change: ChangeKind
  type: string
  name: string
  /** What differs inside a changed item; empty for an added or removed one. */
  values: ValueChange[]
}

export interface ComparisonArea {
  title: string
  items: ComparisonItem[]
}

/** What differs between an older and a newer version of a design. */
export interface DesignComparison {
  identical: boolean
  areas: ComparisonArea[]
  /** How many parts of the drawing differ only in how they look. */
  layout: { moved: number, restyled: number, reordered: number }
}
