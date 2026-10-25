import { useCallback, useEffect, useRef, useState } from 'react'

// Debounced write for imask fields; returns the value to display (the typed one while a write is pending).
// react-imask re-applies `value` on every render, so showing the stale committed value would revert the typing.
export const useDebouncedCommit = <T>(
  value: T,
  fn: (value: T) => void,
  debounceTime: number,
): [T, (value: T) => void] => {
  const [pending, setPending] = useState<{ value: T } | null>(null)

  // Held in a ref so a parent re-render never cancels a pending write.
  const fnRef = useRef(fn)
  fnRef.current = fn

  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const cancelPending = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = undefined
  }, [])

  const commit = useCallback(
    (next: T) => {
      cancelPending()
      if (debounceTime <= 0) {
        fnRef.current(next)
        return
      }
      setPending({ value: next })
      timerRef.current = setTimeout(() => {
        timerRef.current = undefined
        setPending(null)
        fnRef.current(next)
      }, debounceTime)
    },
    [cancelPending, debounceTime],
  )

  // An outside change (reset, setValue) wins over an uncommitted edit.
  useEffect(() => {
    cancelPending()
    setPending(null)
  }, [value, cancelPending])

  useEffect(() => () => cancelPending(), [cancelPending])

  return [pending ? pending.value : value, commit]
}
