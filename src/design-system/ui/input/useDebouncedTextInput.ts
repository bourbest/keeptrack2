import { useCallback, useEffect, useRef, useState } from 'react'

export interface UseDebouncedTextInputArgs {
  // The committed (react-hook-form) value the input trails.
  value: string | null | undefined
  // Write to form state.
  onChange: (value: string | null) => void
  // Optional call-site `onChange`, fired with the same value on each commit.
  extraOnChange?: (value: string | null) => void
  // Delay before a keystroke reaches form state. `<= 0` commits immediately
  // (synchronously) — the input still keeps a local echo so the two code paths
  // stay identical.
  debounceTime: number
}

export interface UseDebouncedTextInput {
  // Local echo for the `<input value>`, updated on every keystroke so typing shows
  // instantly while the write to form state trails by `debounceTime`.
  value: string
  // Feed each raw input value here (`e.target.value`); empty string is stored as
  // `null`, matching `ControlledTextField`.
  handleChange: (raw: string) => void
  // Commit a value to form state immediately, bypassing the debounce — for a clear
  // button, where waiting would feel wrong.
  commit: (next: string | null) => void
}

// The controlled, debounced, resettable text-input mechanism shared by
// `ControlledTextField` (debounce auto-enabled inside a `filters` form) and
// `ControlledDebouncedTextField` (explicit `debounceTime`). Each keystroke updates
// a local echo instantly, but the write to form state is deferred by
// `debounceTime` (or immediate when `<= 0`). Pushing a value in from the outside
// (`reset`, `setValue`, back button, a clear) is adopted and cancels any pending
// write. Callbacks are held in refs so a parent re-render can never cancel a
// pending debounced commit.
export const useDebouncedTextInput = ({
  value,
  onChange,
  extraOnChange,
  debounceTime,
}: UseDebouncedTextInputArgs): UseDebouncedTextInput => {
  const [local, setLocal] = useState<string>(value ?? '')

  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const extraOnChangeRef = useRef(extraOnChange)
  extraOnChangeRef.current = extraOnChange

  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const cancelPending = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = undefined
  }, [])

  const commit = useCallback(
    (next: string | null) => {
      cancelPending()
      // Sync the echo too, so an immediate `commit` (a clear button) updates the
      // display even when the committed value doesn't change — e.g. clearing an
      // uncommitted edit whose form value is already empty, which wouldn't trip
      // the value-sync effect below.
      setLocal(next ?? '')
      onChangeRef.current(next)
      extraOnChangeRef.current?.(next)
    },
    [cancelPending],
  )

  const handleChange = useCallback(
    (raw: string) => {
      setLocal(raw)
      const next = raw || null // reconvert empty string to null
      cancelPending()
      if (debounceTime > 0) timerRef.current = setTimeout(() => commit(next), debounceTime)
      else commit(next)
    },
    [cancelPending, commit, debounceTime],
  )

  // Form → input sync: when the value changes from the outside (reset, setValue,
  // back button, programmatic clear), adopt it and drop any pending debounce. On
  // our own committed write this is a no-op (`local` already equals the value).
  useEffect(() => {
    cancelPending()
    setLocal(value ?? '')
  }, [value, cancelPending])

  useEffect(() => () => cancelPending(), [cancelPending])

  return { value: local, handleChange, commit }
}
