import { useEffect } from 'react'
import type { useEditorSelection } from './FormTemplateEditor-hooks'

/** Scrolls the canvas to the node of each reveal request (a new field, a moved one, the first error). */
export const useRevealNode = (
  container: HTMLElement | null,
  reveal: ReturnType<typeof useEditorSelection>['reveal'],
) => {
  useEffect(() => {
    if (!reveal.count || !container) return
    container
      .querySelector(`[data-node-id="${CSS.escape(reveal.id)}"]`)
      ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [container, reveal])
}
