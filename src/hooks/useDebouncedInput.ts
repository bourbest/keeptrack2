import { useEffect, useState } from 'react'

/**
 * A text field bound to a value that must not change on every keystroke (a search in the URL): the field keeps what is
 * typed and `onCommit` receives it once the typing pauses for `delayMs`. A change of `value` from elsewhere (back
 * button, link) replaces the field's text. Pass a stable `onCommit`.
 */
export const useDebouncedInput = (value: string, onCommit: (value: string) => void, delayMs: number) => {
  const [input, setInput] = useState(value)
  const [previousValue, setPreviousValue] = useState(value)

  if (value !== previousValue) {
    setPreviousValue(value)
    if (value !== input) setInput(value)
  }

  useEffect(() => {
    if (input === value) return
    const timer = setTimeout(() => onCommit(input), delayMs)
    return () => clearTimeout(timer)
  }, [input, value, onCommit, delayMs])

  return [input, setInput] as const
}
