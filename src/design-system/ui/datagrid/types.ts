import type { DateOnly } from '@ds/core/date'
import type { Breakpoint, Theme } from '@mui/material/styles'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { PaginationParams } from '../pagination'
import type { EnumObject } from '../enum/types'
import type { EnumStepperState } from '../enum/stepperState'

export type Align = 'left' | 'right' | 'center'

// Per-type value shapes. The TS variant for each type narrows `getValue` /
// `getFormatted` to the value this type knows how to render.
export type StringValue = string | null | undefined
export type NumberValue = number | null | undefined
export type DateValue = Date | string | null | undefined
export type DateOnlyValue = DateOnly | string | null | undefined

/**
 * Theme palette keys that have a `.main` color. Derived from the theme so
 * module-augmented palette colors (e.g. a custom `brand` palette) are picked
 * up automatically.
 */
export type RowPalette = {
  [K in keyof Theme['palette']]: Theme['palette'][K] extends { main: string } ? K : never
}[keyof Theme['palette']]

// --- Base column ------------------------------------------------------------

export interface CommonColumnFields<TRow, TValue = unknown> {
  /** Header label. Each type may resolve its own default. */
  header?: string

  /**
   * Offer this column in the toolbar's column-visibility control. Default:
   * `true`. Action columns are never listed.
   */
  hideable?: boolean

  /** Custom header rendering. */
  renderHeader?: (column: ColumnDef<TRow>) => ReactNode

  /**
   * Custom cell rendering. When provided, replaces the type's entire default
   * cell — including chrome like the chip wrapper. Use `getFormatted` instead
   * when you only need to customize the text shown inside the type's chrome.
   */
  renderCell?: (row: TRow, column: ColumnDef<TRow>) => ReactNode

  /**
   * Customize the text the column type renders without replacing its chrome.
   * Called only when the value is non-empty and only when `renderCell` is not
   * set.
   */
  getFormatted?: (value: TValue, row: TRow, column: ColumnDef<TRow>) => ReactNode

  /** Cell alignment. Each type provides its own default. */
  align?: Align

  /**
   * Placeholder rendered when the resolved cell value is `null`, `undefined`,
   * or `''`. Only used when no `renderCell` is provided. Default: empty.
   */
  emptyPlaceholder?: ReactNode

  /**
   * Tooltip content. When this returns a non-nullish string for a row, the grid
   * renders the `Help` component next to the cell content.
   */
  getTooltip?: (row: TRow) => string | undefined

  // --- Sizing ---
  width?: number | string
  minWidth?: number | string
  flexGrow?: number
  flexShrink?: number

  /** Shrink the column to its content (`width: 1%; white-space: nowrap;`). */
  isAdjusted?: boolean

  /** Stick the column to the side while the body scrolls horizontally. */
  pinned?: boolean

  /**
   * Keep the column in the table but drop it from the card layout (card mode).
   * Distinct from `visibilityModel`, which hides a column in both layouts.
   */
  hiddenInCard?: boolean
}

/** Single-field column. Sortable. */
export interface FieldColumn<TRow> {
  /** Field name on the row. Also the sort field and the column's React key. */
  name: keyof TRow & string
  /** Forbidden — when `getValue` is absent the value is read from `row[name]`. */
  getValue?: never
  /** If true, the header is clickable and the column participates in `sortModel`. */
  sorted?: boolean
}

/** Composite / computed column. Not sortable. */
export interface ComputedColumn<TRow, TValue> {
  /** Stable identifier; not constrained to row fields. Must be unique. */
  name: string
  /** Compute the cell value from the row. */
  getValue: (row: TRow) => TValue
  /** Forbidden — computed columns cannot be sorted. */
  sorted?: never
}

export type BaseColumnDef<TRow, TValue = unknown> = CommonColumnFields<TRow, TValue> &
  (FieldColumn<TRow> | ComputedColumn<TRow, TValue>)

// --- Actions ----------------------------------------------------------------

/** Fields common to every row action, independent of its behavior. */
interface RowActionBase<TRow> {
  /** Lucide icon for the icon button / menu-item start icon — rendered through the `<Icon>` wrapper. */
  icon: LucideIcon
  /** Visible text — menu-item label and icon-button aria-label (and the tooltip when `tooltip` is absent). */
  label: string
  /**
   * Rich tooltip content for this row (e.g. a multi-line list). Falls back to
   * `label` when absent; `label` still drives the aria-label / menu-item text.
   */
  tooltip?: (row: TRow) => ReactNode
  /**
   * Omit the action entirely for this row. Distinct from `disabled`, which keeps
   * the action listed but greyed out.
   */
  hidden?: (row: TRow) => boolean
  /** A badge on the icon — `'dot'` for a presence dot, a number for a count. */
  badge?: (row: TRow) => 'dot' | number | undefined
  /** Returns `true` to disable the action for this row (still listed, greyed out). */
  disabled?: (row: TRow) => boolean
  /** Optional theme palette key applied to the control — typically `'error'`. */
  palette?: (row: TRow) => RowPalette | undefined
}

/**
 * A single row-level action declared on an `'action'` column. Behavior is
 * `href` XOR `onClick`, in row-callback form (consistent with `disabled` /
 * `palette`). `href` actions render as real `<a>` (routed through the theme
 * `LinkComponent`); see `src/action-list/SPEC.md`.
 */
export type RowAction<TRow> = RowActionBase<TRow> &
  (
    | { onClick: (row: TRow) => void; href?: never }
    | {
        /** Builds the destination URL from the row. */
        href: (row: TRow) => string
        /** `<a target>` attribute. When `'_blank'`, `rel="noopener noreferrer"` is added. */
        target?: '_self' | '_blank'
        onClick?: never
      }
    // A passive indicator — no click target; just an icon (+ optional badge / tooltip).
    // Always rendered inline (it can't live in the collapsed overflow menu).
    | { onClick?: never; href?: never }
  )

// --- Per-type variants ------------------------------------------------------

// Shared shape for the enum-registry column types (`enumChip`, `enumStepper`):
// the registered `set` drives the rendering, so per-column render/format
// functions are forbidden. Each variant adds its own `type` tag (and the
// stepper its `getState`).
type EnumColumnBase<TRow> = Omit<BaseColumnDef<TRow, StringValue>, 'renderCell' | 'getFormatted'> & {
  /** The registered enum set whose descriptors drive color/icon/label. */
  set: EnumObject
  /** Forbidden — the set + registry own the rendering. */
  renderCell?: never
  getFormatted?: never
}

export interface ColumnDefByType<TRow> {
  string: BaseColumnDef<TRow, StringValue> & {
    type?: 'string'
    /** Let the cell wrap onto multiple lines. By default `'string'` cells
     *  truncate with an ellipsis; set `wrap` to keep the full wrapped text.
     *  `'string'` only. */
    wrap?: boolean
  }
  number: BaseColumnDef<TRow, NumberValue> & {
    type: 'number'
  }
  currency: BaseColumnDef<TRow, NumberValue> & {
    type: 'currency'
    /** Forbidden — currency columns are always right-aligned. */
    align?: never
  }
  currencydecimal: BaseColumnDef<TRow, NumberValue> & {
    type: 'currencydecimal'
    /** Forbidden — currency columns are always right-aligned. */
    align?: never
  }
  date: BaseColumnDef<TRow, DateValue> & { type: 'date' }
  dateonly: BaseColumnDef<TRow, DateOnlyValue> & { type: 'dateonly' }
  reference: BaseColumnDef<TRow, StringValue> & {
    type: 'reference'
    /** Optional URL builder. When present, the reference renders as a `<Link>`. */
    href?: (row: TRow) => string
    /** `<a target>` attribute. Only meaningful when `href` is set. Default: `'_self'`. */
    target?: '_self' | '_blank'
  }
  title: BaseColumnDef<TRow, StringValue> & { type: 'title' }
  titleSubtitle: BaseColumnDef<TRow, StringValue> & {
    type: 'titleSubtitle'
    /** Static text prepended to the subtitle value. */
    subtitlePrefix?: string
    /** Placeholder rendered on the subtitle line when the subtitle value is empty. */
    subtitleEmptyPlaceholder?: ReactNode
  } & (
      | {
          /** Row field whose value renders as the subtitle line. */
          subtitle: keyof TRow & string
          getSubtitle?: never
        }
      | {
          subtitle?: never
          /** Compute the subtitle value from the row. */
          getSubtitle: (row: TRow) => StringValue
        }
    )
  // Enum chip: a value of a registered enum set, rendered as a chip whose
  // color/icon/label come from the set (registerEnumSet) — never per-column
  // functions, so the grid chip can't drift from a standalone <EnumChip>. The
  // cell's raw value (an enum member in the row) is the lookup key.
  enumChip: EnumColumnBase<TRow> & {
    type: 'enumChip'
  }
  // Enum stepper: the row's enum value placed on the flow registered for `set`
  // (registerEnumSet's `order`), rendered as an <EnumStepper> — same registry as
  // the enum chip, so labels can't drift. The cell's raw value is the current
  // step; `getState` supplies the per-row blocked/rejected modifier, and `getSteps`
  // the per-row flow when not every row runs the same stages.
  enumStepper: EnumColumnBase<TRow> & {
    type: 'enumStepper'
    /** Per-row flow modifier — return `'blocked'`/`'rejected'` for stalled rows. Default `'active'`. */
    getState?: (row: TRow) => EnumStepperState
    /**
     * Per-row flow — return the stages *this* row runs when they vary by row (a financing
     * program that skips a stage), so its rail isn't padded with stages it never has.
     * Narrows the registered order; keep its sequence. Return `undefined` for the registered flow.
     */
    getSteps?: (row: TRow) => readonly string[] | undefined
  }
  action: Omit<CommonColumnFields<TRow, unknown>, 'renderCell' | 'align' | 'getFormatted' | 'emptyPlaceholder'> & {
    type: 'action'
    /** Required free-form identifier. Used as the React / visibility key. */
    name: string
    /** Required. Static list of actions, in render order. */
    actions: RowAction<TRow>[]
    // Forbidden fields
    renderCell?: never
    getValue?: never
    getFormatted?: never
    sorted?: never
    isAdjusted?: never
    align?: never
    emptyPlaceholder?: never
    hideable?: never
  }
}

export type ColumnType = keyof ColumnDefByType<unknown>
export type ColumnDef<TRow> = ColumnDefByType<TRow>[ColumnType]

// --- Runtime behavior registry shape ---------------------------------------

/**
 * Runtime behavior per column type. The grid reads layout metadata from here;
 * the cell rendering itself lives in the per-type components under `cells/`
 * (mapped in `cells/index.ts`), keyed by the same tags. Adding a type means
 * adding an entry here, a variant in `ColumnDefByType`, and a cell component.
 */
export interface ColumnTypeBehavior {
  /** Default `align` used when the column doesn't set one. */
  defaultAlign?: Align
  /**
   * Header label fallback when `column.header` is absent. An i18n key in the
   * `global` namespace, resolved by the grid (e.g. action columns).
   */
  defaultHeaderKey?: string
  /** Pin side used when `pinned: true`. Default: `'left'`. */
  pinSide?: 'left' | 'right'
}

// --- Sort -------------------------------------------------------------------

export interface SortModel<TRow> {
  /** The `name` of the sorted column. Only `FieldColumn`s are sortable. */
  name: keyof TRow & string
  direction: 'asc' | 'desc'
}

// --- Row state --------------------------------------------------------------

/** A sort state a boundary channel is meaningful under. */
export type BoundarySort<TRow> =
  /** Unsorted — an inherent order (a chronological calendar, a ranked list). */
  | null
  /** Sorted by this field, either direction. */
  | (keyof TRow & string)
  /** This field in this direction only. */
  | SortModel<TRow>

/**
 * A boundary channel. A stripe is drawn above the first row of each run of
 * equal `group`.
 */
export interface RowBoundary<TRow> {
  /**
   * Comparable run key — compared with `Object.is` against the previous
   * *rendered* row's key for the same channel. `undefined` never starts a run.
   */
  group: string | number | boolean | undefined
  /** Stripe color. Defaults to `'primary'`. */
  palette?: RowPalette
  /**
   * Sort states this channel is meaningful under. The stripe is drawn only
   * while the grid's active sort matches one of them; under any other sort the
   * channel is inert. Omitted → always drawn.
   *
   * Worth pinning a direction whenever the stripe's color carries meaning
   * rather than just delimiting groups: reversing the sort keeps the runs
   * contiguous but moves the stripe to the other end of each one.
   */
  sorted?: BoundarySort<TRow> | BoundarySort<TRow>[]
}

/** Row tint. All a paginated grid may return. */
export interface RowTint {
  /** Soft background tint for the whole row. */
  palette?: RowPalette
}

/** Tint plus run boundaries. Reachable only on an unpaginated grid. */
export interface RowStyle<TRow> extends RowTint {
  /**
   * One or more boundary channels. **Every** channel whose `group` differs from
   * the previous rendered row's draws its own stripe; array order is the
   * top-to-bottom stacking order of those stripes, not a precedence.
   *
   * Channels are positional: a consumer must return the same channels, in the
   * same order, for every row.
   */
  boundary?: RowBoundary<TRow> | RowBoundary<TRow>[]
}

// --- Visibility -------------------------------------------------------------

/** Map of column `name` → visible. Missing entries are treated as visible. */
export type ColumnVisibilityModel = Record<string, boolean>

// --- Selection --------------------------------------------------------------

export type RowId = string | number
export type SelectableMode = 'single' | 'multi'
/** Always an array. In 'single' mode it holds at most one id. */
export type SelectionModel = readonly RowId[]

// --- Pagination -------------------------------------------------------------

export type { PaginationParams }

export interface DataGridPaginationProps {
  /** Enables pagination. Default: `true`. */
  paginated?: boolean
  /** Required when `paginated !== false`. */
  pagination?: PaginationParams
  /** Required when `paginated !== false`. */
  onPaginationChange?: (next: PaginationParams) => void
  /** If true, render the page-size selector. Default: false. */
  canChangePageSize?: boolean
  /** Page-size options when `canChangePageSize` is true. Default: [25, 50, 100]. */
  pageSizeOptions?: number[]
}

// --- Grouping ---------------------------------------------------------------

/** One group: its own row's values and the rows under it. The consumer builds it. */
export interface Group<TRow> {
  /** Identity: selection, collapse state, React key. Unique across the groups passed. */
  key: string
  /**
   * The group row's cell values, by column name. Each renders through its column's
   * type, without the column's per-row hooks. Missing or null → empty cell.
   */
  values?: Partial<Record<string, unknown>>
  rows: TRow[]
}

/**
 * Where the rows come from: a flat list, or groups the consumer built (a server's,
 * or reduced from flat rows). Groups and their rows render in the order given.
 */
export type DataGridRowSource<TRow> =
  | { rows: TRow[]; groups?: never }
  | {
      /**
       * Must be referentially stable between renders that don't change it.
       * With pagination, `offset` and `limit` count groups.
       */
      groups: Group<TRow>[]
      rows?: never
    }

// --- Grid props -------------------------------------------------------------

export interface DataGridBaseProps<TRow> {
  columns: ColumnDef<TRow>[]

  /** Field used as the React key for each row. Default: 'id'. */
  dataSourceIdKey?: keyof TRow & string

  loading?: boolean

  /** Use the "no results for filter" empty label instead of the generic one. */
  hasFilters?: boolean

  /**
   * Keep the toolbar and the header row in view while the page scrolls. Both
   * follow the page's vertical scroll, stacked below the app's fixed chrome — the
   * grid never scrolls vertically itself, so the page keeps the only vertical
   * scrollbar. A table wider than its container scrolls sideways inside it, header
   * and body together in one table, so every column stays aligned and the page is
   * never pushed sideways. Default: `false`.
   */
  headerSticky?: boolean
  /**
   * Height of the app's own fixed chrome (app bar + banners), which the sticky
   * toolbar and header row come to rest below. Number → px; string → CSS.
   * Normally published by the app shell through `StickyOffsetProvider` and read
   * automatically; pass this only for a grid living inside unusual chrome.
   * Default: the published offset, or `0`.
   */
  headerStickyOffset?: number | string

  /**
   * Drop the container's rounded corners, for a grid whose host already owns its
   * edges — a dialog body run edge to edge, a panel that draws its own frame. The
   * corners are the only thing it drops: the border, shadow and surface color
   * stay, because a grid still has to read as a grid against whatever it was put
   * in. Same meaning as MUI's `square` on `Paper`. Default: `false`.
   */
  square?: boolean

  /**
   * Tighten row and cell spacing for wide or scan-heavy grids. Does not change
   * the font size — horizontal padding is where the width is. Explicit, not
   * responsive; card mode is the small-viewport answer. Default: `false`.
   */
  dense?: boolean

  /**
   * Free-form content for the grid toolbar — typically batch actions on the
   * selected rows. The grid owns the toolbar's placement, stickiness and
   * measurement; a consumer passes controls, never positions them.
   */
  toolbar?: ReactNode

  /**
   * Render the column-visibility control at the end of the grid toolbar.
   * Requires `onVisibilityModelChange`. Action columns and columns declaring
   * `hideable: false` are not listed; with nothing listable the control does
   * not render.
   */
  columnControl?: boolean

  /**
   * Below this breakpoint the grid reflows each row into a card instead of a
   * `<Table>` row. `false` disables card mode (always a table). Default: `'md'`.
   */
  cardBelow?: Breakpoint | false

  /**
   * Below which breakpoint row actions (all `action` columns) collapse into an
   * overflow "⋮" menu instead of inline icon buttons. Mirrors `cardBelow`:
   * a `Breakpoint` collapses below it; `false` never collapses (always inline
   * icon buttons). Default: `'lg'`. Ignored when `alwaysActionMenu` is set.
   */
  actionMenuBelow?: Breakpoint | false

  /**
   * Always render row actions as an overflow "⋮" menu, at every viewport size
   * (overrides `actionMenuBelow`). Default: `false`.
   */
  alwaysActionMenu?: boolean

  /**
   * Content a row opens onto, in place beneath it. The grid adds a leading chevron
   * cell as the toggle; `undefined` for a row with nothing to reveal leaves that
   * row's cell empty. The content mounts only while open. A row click opens a row's
   * detail and the chevron never selects, so once some row has a detail a selectable
   * grid moves selection onto a checkbox on every row.
   */
  getRowDetail?: (row: TRow) => ReactNode | undefined

  // sort. Optional: a grid whose order is inherent (a payment calendar is
  // chronological) has no sort, and then no header renders a sort label even for
  // a column declaring `sorted: true`.
  sortModel?: SortModel<TRow> | null
  onSortModelChange?: (model: SortModel<TRow> | null) => void

  // visibility (parent-owned; no built-in UI yet)
  visibilityModel?: ColumnVisibilityModel
  onVisibilityModelChange?: (model: ColumnVisibilityModel) => void

  // selection. In `'multi'` mode a shift-click extends from the last row clicked
  // to the row clicked, in rendered order; re-extending to a nearer row shrinks
  // the range back.
  selectable?: boolean | SelectableMode
  selectionModel?: SelectionModel
  /**
   * `groups` — present only when the grid is grouped: the keys of groups whose
   * selectable rows are all selected; empty in single selection. They are derived when the
   * selection changes: a refetched `groups` that changes a selected group's rows doesn't call back by itself.
   */
  onSelectionModelChange?: (model: SelectionModel, groups?: readonly string[]) => void
  /** A rejected row reads greyed (text in the disabled color) and its checkbox, when shown, is disabled. */
  isRowSelectable?: (row: TRow) => boolean
}

/**
 * Per-row visual state. Must be referentially stable (`useCallback` / module
 * scope): the grid resolves it once per `(rows, getRowStyle, sortModel)` change,
 * and an unstable identity re-runs the pass on every render and defeats row
 * memoization.
 */
export type GetRowStyle<TRow, TStyle> = (row: TRow) => TStyle | undefined

/**
 * A grid handed one page of rows. Boundaries are unreachable here: the walk
 * compares each row against the previous *rendered* one, so a run changing
 * exactly at a page seam loses its stripe and the grid cannot even detect it —
 * it holds one page and does not know the row before it.
 */
export type DataGridPagedProps<TRow> = DataGridBaseProps<TRow> & {
  pagination: PaginationParams
  onPaginationChange: (next: PaginationParams) => void
  /**
   * No-op override kept for callers that predate `pagination` being the switch.
   * Supplying `pagination` is what turns pagination on.
   */
  paginated?: boolean
  /** If true, render the page-size selector. Default: false. */
  canChangePageSize?: boolean
  /** Page-size options when `canChangePageSize` is true. Default: [25, 50, 100]. */
  pageSizeOptions?: number[]
  /** Tint only — see {@link DataGridPagedProps}. */
  getRowStyle?: GetRowStyle<TRow, RowTint>
}

/** A grid rendering a whole dataset. Every run edge is on screen, so boundaries are exact. */
export type DataGridUnpagedProps<TRow> = DataGridBaseProps<TRow> & {
  pagination?: never
  onPaginationChange?: never
  paginated?: false
  canChangePageSize?: never
  pageSizeOptions?: never
  getRowStyle?: GetRowStyle<TRow, RowStyle<TRow>>
}

export type DataGridProps<TRow> = (DataGridPagedProps<TRow> | DataGridUnpagedProps<TRow>) & DataGridRowSource<TRow>
