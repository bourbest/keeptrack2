import * as yup from '@ds/core/yup'
import { DataGridProps, GridPaginationMeta, GridPaginationModel } from '@mui/x-data-grid'
import { useCallback, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { UseUrlFiltersOptions } from './filters'
import { useUrlListParams } from './listParams'

export interface PaginationParams {
  offset: number
  limit: number
}

export const usePaginationParams = (
  data: unknown[],
  dataPending: boolean,
  { offset, limit }: PaginationParams,
  onChange: (params: PaginationParams) => void,
): Partial<DataGridProps> => {
  const paginationMetaRef = useRef<GridPaginationMeta>({ hasNextPage: dataPending || data.length === limit })

  const paginationMeta = useMemo(() => {
    const hasNextPage = dataPending || data.length === limit
    if (paginationMetaRef.current?.hasNextPage !== hasNextPage) {
      paginationMetaRef.current = { hasNextPage }
    }
    return paginationMetaRef.current
  }, [dataPending, data.length, limit])

  const onPaginationModelChange = useCallback(
    ({ page, pageSize }: GridPaginationModel) => {
      onChange({ offset: page * pageSize, limit: pageSize })
    },
    [onChange],
  )
  return useMemo<Partial<DataGridProps>>(
    () => ({
      pagination: true,
      paginationMode: 'server',
      loading: dataPending,
      paginationMeta,
      rowCount: paginationMeta.hasNextPage
        ? (Math.floor(offset / limit) + 2) * limit // Estimate total for next page
        : offset + data.length, // Exact count when on last page
      paginationModel: {
        pageSize: limit,
        page: Math.floor(offset / limit),
      },
      onPaginationModelChange,
    }),
    [dataPending, paginationMeta, offset, limit, data.length, onPaginationModelChange],
  )
}

export interface UseUrlPaginationOptions {
  /** Default page size when the limit is absent from the URL. Defaults to 25. */
  defaultLimit?: number
  /** URL query param name for the offset. Defaults to `'offset'`. */
  offsetParam?: string
  /** URL query param name for the limit. Defaults to `'limit'`. */
  limitParam?: string
  /**
   * If true (default), URL updates use `replace` so pagination changes don't pollute browser
   * history.
   */
  replace?: boolean
}

/**
 * Hook for syncing pagination state with URL search params.
 *
 * Default values (`offset=0`, `limit=defaultLimit`) are stripped from the URL to keep it clean.
 *
 * @returns Tuple `[pagination, setPagination]`
 *
 * @example
 * ```tsx
 * const [pagination, setPagination] = useUrlPagination({ defaultLimit: 25 })
 * const paginationProps = usePaginationParams(data, isPending, pagination, setPagination)
 * return <DataGrid {...paginationProps} {...otherProps} />
 * ```
 */
export const useUrlPagination = (
  options: UseUrlPaginationOptions = {},
): readonly [PaginationParams, (params: PaginationParams) => void] => {
  const { defaultLimit = 25, offsetParam = 'offset', limitParam = 'limit', replace = true } = options
  const [searchParams, setSearchParams] = useSearchParams()

  const pagination = useMemo<PaginationParams>(() => {
    const rawOffset = searchParams.get(offsetParam)
    const rawLimit = searchParams.get(limitParam)
    const parsedOffset = rawOffset === null ? 0 : Math.max(0, Math.floor(Number(rawOffset)) || 0)
    const parsedLimit = rawLimit === null ? defaultLimit : Math.max(1, Math.floor(Number(rawLimit)) || defaultLimit)
    return { offset: parsedOffset, limit: parsedLimit }
  }, [searchParams, offsetParam, limitParam, defaultLimit])

  const setPagination = useCallback(
    (params: PaginationParams) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (params.offset === 0) next.delete(offsetParam)
          else next.set(offsetParam, String(params.offset))
          if (params.limit === defaultLimit) next.delete(limitParam)
          else next.set(limitParam, String(params.limit))
          return next
        },
        { replace },
      )
    },
    [setSearchParams, offsetParam, limitParam, defaultLimit, replace],
  )

  return [pagination, setPagination] as const
}

export interface UseUrlFiltersAndPaginationOptions extends UseUrlFiltersOptions, UseUrlPaginationOptions {
  /**
   * If true (default), changing filters, restoring preferences, or resetting filters resets
   * pagination back to the first page (keeping the current limit).
   */
  resetPaginationOnFilterChange?: boolean
}

/**
 * Hook combining {@link useUrlFilters} and {@link useUrlPagination} for typical list pages where
 * both filters and pagination should live in the URL.
 *
 * Pagination params (`offset`, `limit`) are kept *outside* the yup schema, so the schema stays
 * clean. Pagination is **never** persisted to the saved preference — only the schema's filters
 * are. By default, any change that affects the filter set (calling `setFilters`, `reset`, or
 * `preferences.restore`) resets pagination to the first page.
 *
 * Compose with {@link usePaginationParams} to get DataGrid-ready props.
 *
 * @example
 * ```tsx
 * const filterSchema = yup.object({
 *   search: yup.string().default(''),
 *   status: yup.string().oneOf(['active', 'inactive']),
 * })
 *
 * const { filters, setFilters, reset, preferences, hasFilters, pagination, setPagination } =
 *   useUrlFiltersAndPagination(filterSchema, {
 *     storageKey: 'orders-filters',
 *     preferencesEnabledKey: 'orders-filters-enabled',
 *     defaultLimit: 25,
 *   })
 *
 * const { data, isPending } = useQuery({ ...filters, ...pagination })
 * const paginationProps = usePaginationParams(data, isPending, pagination, setPagination)
 *
 * return <DataGrid {...paginationProps} rows={data} />
 * ```
 *
 * @deprecated Use {@link useUrlListParams} instead, which adds URL **sort** to
 * the filters + pagination composition. This remains as a thin wrapper that
 * simply doesn't surface the sort state. Removal target: same major as the MUI
 * `<DataGrid>` / `usePaginationParams` removals.
 */
export const useUrlFiltersAndPagination = <T extends yup.AnyObject>(
  schema: yup.ObjectSchema<T>,
  options: UseUrlFiltersAndPaginationOptions = {},
) => {
  // Delegate to `useUrlListParams` (no sort configured) and drop `sort` /
  // `setSort` from the surface — behavior for existing consumers is unchanged.
  const { filters, setFilters, reset, preferences, hasFilters, pagination, setPagination } =
    useUrlListParams(schema, options)
  return { filters, setFilters, reset, preferences, hasFilters, pagination, setPagination }
}
