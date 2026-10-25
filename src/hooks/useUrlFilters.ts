import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import type { AnyObjectSchema, InferType, Schema } from 'yup'

/** Each key of the schema read from the URL; a missing or invalid value falls back to the key's default. */
const parseFilters = <TSchema extends AnyObjectSchema>(schema: TSchema, searchParams: URLSearchParams) => {
  const defaults = schema.getDefault() as Record<string, unknown>
  return Object.fromEntries(
    Object.entries(schema.fields as Record<string, Schema>).map(([key, field]) => {
      const raw = searchParams.get(key)
      if (raw === null) return [key, defaults[key]]
      try {
        return [key, field.validateSync(raw) as unknown]
      } catch {
        return [key, defaults[key]]
      }
    }),
  ) as InferType<TSchema>
}

/**
 * A list's filters and pagination, kept in the URL only. `schema` gives their shape and defaults (a module constant);
 * `setFilters` merges a patch and removes the keys left at their default.
 */
export const useUrlFilters = <TSchema extends AnyObjectSchema>(schema: TSchema) => {
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = useMemo(() => parseFilters(schema, searchParams), [schema, searchParams])

  const setFilters = useCallback(
    (patch: Partial<InferType<TSchema>>) =>
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          const defaults = schema.getDefault() as Record<string, unknown>
          for (const [key, value] of Object.entries(patch)) {
            if (value === null || value === undefined || value === defaults[key]) next.delete(key)
            else next.set(key, String(value))
          }
          return next
        },
        { replace: true },
      ),
    [schema, setSearchParams],
  )

  return { filters, setFilters }
}
