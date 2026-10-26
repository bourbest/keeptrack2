import type { ControlType, FormGrid } from '@src/types/form-template'
import { useCallback, useMemo } from 'react'
import {
  addGrid,
  applyDrop,
  findNode,
  insertField,
  moveField,
  moveGrid,
  newField,
  newGrid,
  removeField,
  removeGrid,
  selectionAfterRemoval,
  type DragSource,
  type DropEdge,
  type DropTarget,
} from '../template-editor'
import type { EditorForm, useEditorSelection } from './FormTemplateEditor-hooks'

export type CanvasActions = ReturnType<typeof useCanvasActions>

/**
 * The structure changes of the canvas, from the palette, the drag and drop, the menus and the section buttons. Each
 * reads the current grids from the form and writes them back whole.
 */
export const useCanvasActions = (form: EditorForm, { selectedId, select }: ReturnType<typeof useEditorSelection>) => {
  const { getValues, setValue } = form
  const setGrids = useCallback((grids: FormGrid[]) => setValue('grids', grids, { shouldDirty: true }), [setValue])

  /** Click on a palette tile: at the end of the selected section (the selected field's), else of the last one. */
  const addField = useCallback(
    (controlType: ControlType) => {
      let grids = getValues('grids')
      const selected = selectedId ? findNode(grids, selectedId) : undefined
      let grid = selected?.grid ?? grids.at(-1)
      if (!grid) {
        grid = newGrid(grids)
        grids = [grid]
      }
      const field = newField(controlType, grids)
      setGrids(insertField(grids, field, grid.id, grid.fields.length))
      select(field.id, { scroll: true })
    },
    [getValues, selectedId, setGrids, select],
  )

  const drop = useCallback(
    (source: DragSource, target: DropTarget, edge: DropEdge | null) => {
      const result = applyDrop(getValues('grids'), source, target, edge)
      if (!result) return
      setGrids(result.grids)
      select(result.selectedId)
    },
    [getValues, setGrids, select],
  )

  /** One place up or down in its section. */
  const moveFieldBy = useCallback(
    (fieldId: string, delta: -1 | 1) => {
      const grids = getValues('grids')
      const location = findNode(grids, fieldId)
      if (location?.kind !== 'field') return
      setGrids(moveField(grids, fieldId, location.grid.id, location.fieldIndex + delta))
      select(fieldId, { scroll: true })
    },
    [getValues, setGrids, select],
  )

  /** At the end of the section at `gridIndex`. */
  const moveFieldToSection = useCallback(
    (fieldId: string, gridIndex: number) => {
      const grids = getValues('grids')
      const grid = grids[gridIndex]
      if (!grid) return
      setGrids(moveField(grids, fieldId, grid.id, grid.fields.length))
      select(fieldId, { scroll: true })
    },
    [getValues, setGrids, select],
  )

  const deleteField = useCallback(
    (fieldId: string) => {
      const grids = getValues('grids')
      if (selectedId === fieldId) select(selectionAfterRemoval(grids, fieldId))
      setGrids(removeField(grids, fieldId))
    },
    [getValues, selectedId, setGrids, select],
  )

  const addSection = useCallback(() => {
    const grids = addGrid(getValues('grids'))
    setGrids(grids)
    select(grids.at(-1)?.id, { scroll: true })
  }, [getValues, setGrids, select])

  const moveSectionBy = useCallback(
    (gridId: string, delta: -1 | 1) => {
      const grids = getValues('grids')
      const index = grids.findIndex((grid) => grid.id === gridId)
      setGrids(moveGrid(grids, gridId, index + delta))
      select(gridId, { scroll: true })
    },
    [getValues, setGrids, select],
  )

  const deleteSection = useCallback(
    (gridId: string) => {
      const grids = getValues('grids')
      const removed = grids.find((grid) => grid.id === gridId)
      if (selectedId && (selectedId === gridId || removed?.fields.some((field) => field.id === selectedId))) {
        select(undefined)
      }
      setGrids(removeGrid(grids, gridId))
    },
    [getValues, selectedId, setGrids, select],
  )

  return useMemo(
    () => ({
      select,
      addField,
      drop,
      moveFieldBy,
      moveFieldToSection,
      deleteField,
      addSection,
      moveSectionBy,
      deleteSection,
    }),
    [select, addField, drop, moveFieldBy, moveFieldToSection, deleteField, addSection, moveSectionBy, deleteSection],
  )
}
