import { useEffect } from 'react'
import { useFormContainerContext } from './FormContainerProvider'

export interface UseAsyncValidationArgs {
  // True while the data needed to validate the field is still resolving. Holds
  // the form's submit gate (the built-in button disables) without surfacing any
  // field error — a not-yet-validatable field is busy, not invalid.
  loading: boolean
  // The resolved data the schema validates against, published into the form's
  // resolver `context` under `key` once `loading` is false. Read it in a Yup
  // test via `this.options.context[key]`. Must be referentially stable —
  // memoize it — since a new reference re-publishes (and re-validates) every
  // render.
  data: unknown
}

// Wire a field's async validation data into the host `FormContainer` the
// pit-of-success way: hand it the field's loading flag and resolved data, and
// it drives both sides of the lifecycle so the call site declares *what's true*
// instead of pushing errors and gating submit by hand.
//
//   - while `loading`  → a keyed busy blocker holds the submit gate, no error
//   - once loaded      → `data` is published into the resolver `context`, so the
//                        *schema* decides validity — the rule lives in one place,
//                        gates submit (via the resolver), and shows inline on the
//                        field through its normal `fieldState.error` path.
//
// Must be called inside a `FormContainerProvider`. For a non-validation blocker
// (a file still uploading), use `setBusy` from `useFormContainerContext`.
export const useAsyncValidation = (key: string, { loading, data }: UseAsyncValidationArgs): void => {
  const { setBusy, setValidationContext } = useFormContainerContext()
  useEffect(() => {
    setBusy(`async:${key}`, loading)
    setValidationContext(key, loading ? null : data)
    return () => {
      setBusy(`async:${key}`, false)
      setValidationContext(key, null)
    }
  }, [key, loading, data, setBusy, setValidationContext])
}
