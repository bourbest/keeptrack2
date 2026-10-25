import { useMemo } from 'react'
import { useParams } from 'react-router-dom'

// The outcome of resolving the URL params: either the typed, validated values
// or an invalid signal (missing param or failed schema cast) that the container
// renders as `NotFound`.
export type ResolvedParamsResult = { valid: true; params: Record<string, unknown> } | { valid: false }

// Minimal structural view of a yup schema — enough to cast/validate without
// importing yup's runtime into the library (the schema instance is supplied by
// the consumer). `validateSync` both transforms (string → number/enum) and
// throws on invalid input.
interface SyncValidator {
  validateSync: (value: unknown) => unknown
}

// Read the required URL param(s), assert presence, and optionally
// validate/transform them through a yup schema. Returns `{ valid: false }` when
// a param is missing or the schema rejects — both mean "bad URL" → `NotFound`.
//
// `useParams` returns `string | undefined`; this collapses that into a hard
// guarantee for `usePrimary` (each name is a present `string`, or the schema's
// inferred output type).
export const useResolvedParams = (params: string | readonly string[], paramsSchema?: unknown): ResolvedParamsResult => {
  const raw = useParams()
  const isSingle = typeof params === 'string'
  const names = useMemo<string[]>(() => (typeof params === 'string' ? [params] : [...params]), [params])

  // A value-based key so the memo recomputes only when the actual param values
  // change — not on every render when `params`/`paramsSchema` are inline.
  const signature = names.map((name) => `${name}=${raw[name] ?? ''}`).join('&')

  return useMemo<ResolvedParamsResult>(
    () => {
      const values: Record<string, string> = {}
      for (const name of names) {
        const value = raw[name]
        if (value == null) return { valid: false }
        values[name] = value
      }

      if (!paramsSchema) return { valid: true, params: values }

      try {
        const validator = paramsSchema as SyncValidator
        // Single param → validate the bare value and re-key it; list → validate
        // the whole `{ name: value }` object.
        const input = isSingle ? values[names[0]] : values
        const casted = validator.validateSync(input)
        const resolved = isSingle ? { [names[0]]: casted } : (casted as Record<string, unknown>)
        return { valid: true, params: resolved }
      } catch {
        return { valid: false }
      }
    },
    // `signature` captures the relevant `raw` values; `params`/`paramsSchema`
    // are intentionally read fresh inside.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [signature, isSingle],
  )
}
