import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'

export type SortDirection = 'asc' | 'desc'

/**
 * Row-agnostic sort model used at the URL layer. `DataGridPage` narrows
 * `name` to `keyof TRow & string` at its own boundary — a URL is user-editable
 * text and can't be statically narrowed, so the building-block hook stays
 * `string`.
 */
export interface UrlSortModel {
  name: string
  direction: SortDirection
}

export interface UseUrlSortOptions {
  /**
   * Sort applied when the URL has no sort params. Default: `null` (no sort).
   * Optional by design — a grid with no sortable columns never defines one
   * and never sees sort params in its URL.
   */
  defaultSort?: UrlSortModel | null
  /** URL query param for the sorted field. Default: `'sort'`. */
  sortParam?: string
  /** URL query param for the direction. Default: `'dir'`. */
  dirParam?: string
  /** If true (default), URL updates use `replace`. */
  replace?: boolean
}

/**
 * Equality between two sort models: same `name` and same `direction`;
 * `null === null`.
 */
export const sortModelsEqual = (a: UrlSortModel | null, b: UrlSortModel | null): boolean => {
  if (a === b) return true
  if (a === null || b === null) return false
  return a.name === b.name && a.direction === b.direction
}

/**
 * Parse a sort model from URL params (forgiving, like offset/limit):
 * - `sortParam` absent → `defaultSort` (or `null`).
 * - `sortParam` present → `name` is its raw value; `dirParam === 'desc'` →
 *   `'desc'`, anything else → `'asc'`.
 * - `dirParam` present without `sortParam` → ignored.
 */
export const readSortFromParams = (
  params: URLSearchParams,
  defaultSort: UrlSortModel | null,
  sortParam: string,
  dirParam: string,
): UrlSortModel | null => {
  const rawName = params.get(sortParam)
  if (rawName === null || rawName === '') return defaultSort
  const direction: SortDirection = params.get(dirParam) === 'desc' ? 'desc' : 'asc'
  return { name: rawName, direction }
}

/**
 * Write a sort model into `params` in place, with the same strip-defaults
 * discipline as `useUrlPagination`:
 * - model equal to `defaultSort` (or `null`) → both params deleted.
 * - otherwise → `sortParam` set; `dirParam` set only when `'desc'` (`'asc'`
 *   is the implied default and is stripped).
 *
 * Exported so `useUrlListParams` can fold a sort write into a single
 * `setSearchParams` updater alongside the filter/pagination params.
 */
export const writeSortToParams = (
  params: URLSearchParams,
  model: UrlSortModel | null,
  defaultSort: UrlSortModel | null,
  sortParam: string,
  dirParam: string,
): void => {
  if (model === null || sortModelsEqual(model, defaultSort)) {
    params.delete(sortParam)
    params.delete(dirParam)
    return
  }
  params.set(sortParam, model.name)
  if (model.direction === 'desc') params.set(dirParam, 'desc')
  else params.delete(dirParam)
}

/**
 * Hook for syncing a single sort model with URL search params. Symmetric with
 * {@link useUrlPagination}: default/`'asc'` values are stripped from the URL to
 * keep it clean, and the URL is the source of truth.
 *
 * @returns Tuple `[sort, setSort]`
 *
 * @example
 * ```tsx
 * const [sort, setSort] = useUrlSort({ defaultSort: { name: 'date', direction: 'desc' } })
 * ```
 */
export const useUrlSort = (
  options: UseUrlSortOptions = {},
): readonly [UrlSortModel | null, (model: UrlSortModel | null) => void] => {
  const { defaultSort = null, sortParam = 'sort', dirParam = 'dir', replace = true } = options
  const [searchParams, setSearchParams] = useSearchParams()

  const sort = useMemo<UrlSortModel | null>(
    () => readSortFromParams(searchParams, defaultSort, sortParam, dirParam),
    [searchParams, defaultSort, sortParam, dirParam],
  )

  const setSort = useCallback(
    (model: UrlSortModel | null) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          writeSortToParams(next, model, defaultSort, sortParam, dirParam)
          return next
        },
        { replace },
      )
    },
    [setSearchParams, defaultSort, sortParam, dirParam, replace],
  )

  return [sort, setSort] as const
}
