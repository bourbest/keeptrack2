import { addDays, DateOnly, endOfDay } from '@ds/core/date'
import { createContext, useCallback, useContext, useSyncExternalStore } from 'react'
import type {
  SchemaDescription,
  SchemaFieldDescription,
  SchemaObjectDescription,
} from '@ds/core/yup'

// A schema bound may arrive as a native `Date`, a `@ds/core` `DateOnly`, a number
// (length / numeric), or a yup ref (an object — skipped). Reduce date bounds to a
// plain `Date` so inputs can apply them uniformly (the pickers gate on `instanceof Date`).
const toDateBound = (value: unknown): Date | undefined =>
  value instanceof Date ? value : value instanceof DateOnly ? value.toDate() : undefined

// `dateOnly().min/.max(bound, { offsetDays })` records the shift as its own param
// (`minOffsetDays` / `maxOffsetDays`). yup resolves the bound — static or ref — but
// can't shift it for us, so apply the offset here onto whatever Date we resolved.
const applyDayOffset = (date: Date, offset: unknown): Date =>
  typeof offset === 'number' && offset !== 0 ? addDays(date, offset) : date

// Presentational constraints derived from the form's yup schema for one field —
// fed to inputs (the `(optional)` qualifier / `aria-required`, `min`/`max`,
// `minLength`/`maxLength`) so a rule declared in the schema isn't re-declared on
// the input. Purely for A11y / affordance; validation still runs through the resolver.
export interface FieldConstraints {
  // `true` (defined & non-nullable), `false` (schema-known optional/nullable → shows
  // `(optional)`), or absent → `undefined` (field not described / no FormContainer above).
  required?: boolean
  min?: number | Date
  max?: number | Date
  minLength?: number
  maxLength?: number
}

// Shared empty result so a field with no constraints (or no provider above)
// keeps a referentially-stable snapshot and never re-renders from this hook.
const EMPTY: FieldConstraints = {}

const shallowEqual = (a: FieldConstraints, b: FieldConstraints): boolean =>
  a.required === b.required &&
  a.min === b.min &&
  a.max === b.max &&
  a.minLength === b.minLength &&
  a.maxLength === b.maxLength

// Walk a react-hook-form field path (`address.street`, `items[0].qty`) into the
// matching node of a yup schema description, stepping object `fields` and array
// `innerType` (an index segment maps to the element type).
const resolveDescription = (
  root: SchemaObjectDescription,
  path: string,
): SchemaFieldDescription | undefined => {
  const segments = path
    .replace(/\[(\w+)\]/g, '.$1')
    .split('.')
    .filter(Boolean)
  let current: SchemaFieldDescription | undefined = root
  for (const segment of segments) {
    if (!current) return undefined
    if (current.type === 'object') {
      current = (current as SchemaObjectDescription).fields[segment]
    } else if ('innerType' in current && current.innerType) {
      const inner: SchemaFieldDescription | SchemaFieldDescription[] = current.innerType
      current = Array.isArray(inner) ? inner[Number(segment)] : inner
    } else {
      return undefined
    }
  }
  return current
}

const normalize = (description?: SchemaFieldDescription): FieldConstraints => {
  if (!description) return EMPTY
  const constraints: FieldConstraints = {}
  // Required means the user must provide a value — defined AND non-null.
  // `optional === false` is yup's `.defined()` / `.required()`, but a nullable field
  // (e.g. `.defined().nullable()`) accepts `null`, so the user can leave it empty —
  // that's not required. Key off the spec flags, not a `required` test: `number()`
  // doesn't emit one (`number().required()` describes with tests `['min', …]` only).
  // Emit an explicit `false` for a described-but-optional field (drives `(optional)`);
  // a field with no description stays `undefined` (see `compute` → EMPTY).
  if ('optional' in description)
    constraints.required = description.optional === false && description.nullable !== true

  if ('tests' in description && Array.isArray((description as SchemaDescription).tests)) {
    const { type, tests } = description as SchemaDescription
    for (const test of tests) {
      const params = test?.params
      if (!test?.name || !params) continue
      // On a `string` schema, yup's `min`/`max` tests constrain *length*; on
      // `number`/`date` they constrain the value. Refs (`.min(ref('x'))`) come
      // through as objects, not literals — skipped here (resolve in a follow-up).
      if (test.name === 'min') {
        const value = params.min
        if (type === 'string') {
          if (typeof value === 'number') constraints.minLength = value
        } else if (typeof value === 'number' || value instanceof Date) {
          constraints.min = value
        }
      } else if (test.name === 'max') {
        const value = params.max
        if (type === 'string') {
          if (typeof value === 'number') constraints.maxLength = value
        } else if (typeof value === 'number' || value instanceof Date) {
          constraints.max = value
        }
      } else if (test.name === 'length') {
        const value = params.length
        if (typeof value === 'number') {
          constraints.minLength = value
          constraints.maxLength = value
        }
      } else if (test.name === 'min-date') {
        // `@ds/core`'s `dateOnly().min(...)` — its bound is a `DateOnly`/`Date`,
        // shifted by an optional `offsetDays` (e.g. one day after a sibling).
        const value = toDateBound(params.min)
        if (value) constraints.min = applyDayOffset(value, params.minOffsetDays)
      } else if (test.name === 'max-date') {
        // A DateOnly max means the whole day is allowed — push to end of day so the
        // day itself isn't cut off at midnight by the picker's maxDate.
        const value = toDateBound(params.max)
        if (value) constraints.max = endOfDay(applyDayOffset(value, params.maxOffsetDays))
      }
    }
  }
  return Object.keys(constraints).length === 0 ? EMPTY : constraints
}

// A small store the FormContainer pushes the (re-)resolved schema description
// into; field hooks subscribe and read only their own slice. Per-field results
// are memoized and kept referentially stable across description updates when a
// field's constraints are unchanged, so a keystroke that changes one field's
// constraints re-renders only that field.
export class FieldConstraintsStore {
  private description?: SchemaObjectDescription
  private cache = new Map<string, FieldConstraints>()
  private listeners = new Set<() => void>()

  private compute(name: string): FieldConstraints {
    if (!this.description) return EMPTY
    return normalize(resolveDescription(this.description, name))
  }

  setDescription = (description?: SchemaObjectDescription): void => {
    this.description = description
    // Refresh already-requested fields, keeping the previous reference when a
    // field's constraints didn't actually change (so it doesn't re-render).
    for (const name of [...this.cache.keys()]) {
      const previous = this.cache.get(name)!
      const next = this.compute(name)
      this.cache.set(name, shallowEqual(previous, next) ? previous : next)
    }
    this.listeners.forEach((listener) => listener())
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getConstraints = (name: string): FieldConstraints => {
    let cached = this.cache.get(name)
    if (cached === undefined) {
      cached = this.compute(name)
      this.cache.set(name, cached)
    }
    return cached
  }
}

const FieldConstraintsContext = createContext<FieldConstraintsStore | null>(null)

export const FieldConstraintsProvider = FieldConstraintsContext.Provider

// Read the schema-derived constraints for a field. Returns `{}` when there's no
// FormContainer above (legacy forms that build their own RHF) — so `required`
// stays `undefined` (no `(optional)` qualifier shown) and an input can call it
// unconditionally without guarding for the provider.
export const useFieldConstraints = (name: string): FieldConstraints => {
  const store = useContext(FieldConstraintsContext)
  const subscribe = useCallback(
    (onStoreChange: () => void) => (store ? store.subscribe(onStoreChange) : () => {}),
    [store],
  )
  const getSnapshot = useCallback(() => (store ? store.getConstraints(name) : EMPTY), [store, name])
  // The store is synchronous and derived from the schema, so a server render reads the
  // same snapshot a first client render does. Without the third argument React refuses
  // to render this on a server at all.
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
