import { combine } from '@atlaskit/pragmatic-drag-and-drop/combine'
import {
  draggable,
  dropTargetForElements,
  monitorForElements,
} from '@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter'
import {
  autoScrollForElements,
  autoScrollWindowForElements,
} from '@atlaskit/pragmatic-drag-and-drop-auto-scroll/element'
import { attachClosestEdge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/attach-closest-edge'
import { extractClosestEdge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/extract-closest-edge'
import type { Edge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/types'
import type { ControlType } from '@src/types/form-template'
import { useEffect, useState, type RefObject } from 'react'
import type { DragSource, DropEdge, DropTarget } from '../template-editor'

// pragmatic-drag-and-drop: the dragged item carries its `DragSource`, each drop target its `DropTarget` and the edge
// nearest to the pointer. One monitor applies the drop (`useCanvasDropMonitor`); the targets only draw the indicator.

type DndData = Record<string | symbol, unknown>

const sourceOf = (data: DndData) => data.source as DragSource | undefined
const targetOf = (data: DndData) => data.target as DropTarget | undefined

/** A palette tile, copied where it is dropped. */
export const usePaletteDraggable = (ref: RefObject<HTMLElement | null>, controlType: ControlType) => {
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const source: DragSource = { kind: 'palette', controlType }
    return draggable({ element, getInitialData: () => ({ source }) })
  }, [ref, controlType])
}

/**
 * A field of the canvas: dragged unless `canDrag` is false (system field), and a drop target for palette tiles and
 * other fields, before or after it (`top` / `bottom` in one column, `left` / `right` otherwise).
 */
export const useFieldDnd = (
  ref: RefObject<HTMLElement | null>,
  { fieldId, gridId, columnCount, canDrag }: { fieldId: string; gridId: string; columnCount: number; canDrag: boolean },
) => {
  const [edge, setEdge] = useState<Edge | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const source: DragSource = { kind: 'field', fieldId }
    const target: DropTarget = { kind: 'field', fieldId, gridId }
    const allowedEdges: Edge[] = columnCount === 1 ? ['top', 'bottom'] : ['left', 'right']
    const isSelf = (data: DndData) => {
      const dragged = sourceOf(data)
      return dragged?.kind === 'field' && dragged.fieldId === fieldId
    }
    return combine(
      ...(canDrag
        ? [
            draggable({
              element,
              getInitialData: () => ({ source }),
              onDragStart: () => setIsDragging(true),
              onDrop: () => setIsDragging(false),
            }),
          ]
        : []),
      dropTargetForElements({
        element,
        // Itself included: a drop on itself changes nothing, instead of reaching the section behind it.
        canDrop: ({ source: dragged }) => {
          const kind = sourceOf(dragged.data)?.kind
          return kind === 'palette' || kind === 'field'
        },
        getData: ({ input, element: self }) => attachClosestEdge({ target }, { input, element: self, allowedEdges }),
        onDrag: ({ self, source: dragged }) => setEdge(isSelf(dragged.data) ? null : extractClosestEdge(self.data)),
        onDragLeave: () => setEdge(null),
        onDrop: () => setEdge(null),
      }),
    )
  }, [ref, fieldId, gridId, columnCount, canDrag])

  return { edge, isDragging }
}

/**
 * A section: dragged by its handle, a drop target for sections (before or after it) and for fields dropped outside any
 * field (at its end: `isOverEnd`).
 */
export const useSectionDnd = (
  ref: RefObject<HTMLElement | null>,
  handleRef: RefObject<HTMLElement | null>,
  gridId: string,
) => {
  const [edge, setEdge] = useState<Edge | null>(null)
  const [isOverEnd, setIsOverEnd] = useState(false)
  const [isDragging, setIsDragging] = useState(false)

  useEffect(() => {
    const element = ref.current
    const dragHandle = handleRef.current
    if (!element || !dragHandle) return
    const source: DragSource = { kind: 'section', gridId }
    const target: DropTarget = { kind: 'section', gridId }
    const reset = () => {
      setEdge(null)
      setIsOverEnd(false)
    }
    return combine(
      draggable({
        element,
        dragHandle,
        getInitialData: () => ({ source }),
        onDragStart: () => setIsDragging(true),
        onDrop: () => setIsDragging(false),
      }),
      dropTargetForElements({
        element,
        canDrop: ({ source: dragged }) => !!sourceOf(dragged.data),
        getData: ({ input, element: self }) =>
          attachClosestEdge({ target }, { input, element: self, allowedEdges: ['top', 'bottom'] }),
        onDrag: ({ self, source: dragged, location }) => {
          const kind = sourceOf(dragged.data)
          if (kind?.kind === 'section') {
            setEdge(kind.gridId === gridId ? null : extractClosestEdge(self.data))
            setIsOverEnd(false)
          } else {
            setEdge(null)
            setIsOverEnd(location.current.dropTargets[0]?.element === self.element)
          }
        },
        onDragLeave: reset,
        onDrop: reset,
      }),
    )
  }, [ref, handleRef, gridId])

  return { edge, isOverEnd, isDragging }
}

/** Applies every drop of the canvas: the innermost target wins. */
export const useCanvasDropMonitor = (
  onDrop: (source: DragSource, target: DropTarget, edge: DropEdge | null) => void,
) => {
  useEffect(
    () =>
      monitorForElements({
        canMonitor: ({ source }) => !!sourceOf(source.data),
        onDrop: ({ source, location }) => {
          const [innermost] = location.current.dropTargets
          if (!innermost) return
          const dragged = sourceOf(source.data)
          const target = targetOf(innermost.data)
          if (dragged && target) onDrop(dragged, target, extractClosestEdge(innermost.data))
        },
      }),
    [onDrop],
  )
}

/**
 * Scrolls near the edges while dragging: the canvas when it scrolls on its own (`isScrollable`, side-by-side panes),
 * the window otherwise. The library warns when attached to an element that does not scroll.
 */
export const useCanvasAutoScroll = (element: HTMLElement | null, isScrollable: boolean) => {
  useEffect(() => {
    if (!element) return
    return isScrollable ? autoScrollForElements({ element }) : autoScrollWindowForElements()
  }, [element, isScrollable])
}
