import type { ColumnDefByType } from './types'
import type { ResolvedColumn } from './useGridColumns'

/** A linked reference's destination, lifted off the reference so the card can offer it as a button. */
export interface CardReferenceLink<TRow> {
  href: (row: TRow) => string
  target: '_self' | '_blank'
}

/**
 * Card-mode slot assignment, derived 1:1 from each column's `type`. First of a
 * type wins its slot; a later one falls to `content`. Chips stack.
 * `hiddenInCard` columns are dropped, and so is any action column after the first.
 */
export interface CardLayout<TRow> {
  /** First `reference` → row 1. Plain text on a card: its `href` is lifted into `referenceLink`. */
  reference?: ResolvedColumn<TRow>
  referenceLink?: CardReferenceLink<TRow>
  /** First `title` / `titleSubtitle` → the title block. */
  title?: ResolvedColumn<TRow>
  /** First `enumStepper` → the stepper row. */
  stepper?: ResolvedColumn<TRow>
  /** First `action` → row 1, end. */
  actions?: ResolvedColumn<TRow>
  /** Every `enumChip` → row 1, after the reference. */
  chips: ResolvedColumn<TRow>[]
  /** Everything else → the label-over-value grid. */
  content: ResolvedColumn<TRow>[]
}

export const buildCardLayout = <TRow,>(columns: ResolvedColumn<TRow>[]): CardLayout<TRow> => {
  const layout: CardLayout<TRow> = { chips: [], content: [] }

  for (const r of columns) {
    if (r.column.hiddenInCard) continue
    switch (r.type) {
      case 'reference': {
        if (layout.reference) {
          layout.content.push(r)
          break
        }
        const column = r.column as ColumnDefByType<TRow>['reference']
        if (column.href) {
          // A link the size of a reference is a poor tap target on a phone; the card
          // shows the text and offers the link as an icon button instead.
          layout.referenceLink = { href: column.href, target: column.target ?? '_self' }
          layout.reference = { ...r, column: { ...column, href: undefined } }
        } else {
          layout.reference = r
        }
        break
      }
      case 'title':
      case 'titleSubtitle':
        if (layout.title) layout.content.push(r)
        else layout.title = r
        break
      case 'enumStepper':
        if (layout.stepper) layout.content.push(r)
        else layout.stepper = r
        break
      case 'action':
        if (!layout.actions) layout.actions = r
        break
      case 'enumChip':
        layout.chips.push(r)
        break
      default:
        layout.content.push(r)
    }
  }

  return layout
}
