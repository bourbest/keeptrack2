import { useCallback, useEffect, useState } from 'react'

/**
 * Whether the observed element is taller than `maxHeight`, kept up to date as its content or width changes. `ref` goes
 * on the content itself, not on the box that clips it.
 */
export const useOverflow = (maxHeight: number) => {
  const [node, setNode] = useState<HTMLElement | null>(null)
  const [overflows, setOverflows] = useState(false)

  useEffect(() => {
    if (!node) return
    const observer = new ResizeObserver(() => setOverflows(node.offsetHeight > maxHeight))
    observer.observe(node)
    return () => observer.disconnect()
  }, [node, maxHeight])

  return { ref: useCallback((element: HTMLElement | null) => setNode(element), []), overflows }
}
