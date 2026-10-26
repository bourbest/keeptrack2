import type { Unsaved } from '@src/types/common'
import type { FormTemplate } from '@src/types/form-template'
import { useCallback, useEffect, useState } from 'react'
import type { FieldErrors, UseFormReturn } from 'react-hook-form'
import { hasPropertyErrors, nodeIdsInError, type TemplateEditorValues } from '../template-editor-schema'

export type EditorTab = 'fields' | 'properties' | 'preview'

export type EditorForm = UseFormReturn<TemplateEditorValues>

/** The selected section or field, and a request to scroll the canvas to it (bumped on each request). */
export const useEditorSelection = () => {
  const [selectedId, setSelectedId] = useState<string>()
  const [reveal, setReveal] = useState({ id: '', count: 0 })

  const select = useCallback((id: string | undefined, { scroll = false } = {}) => {
    setSelectedId(id)
    if (scroll && id) setReveal((previous) => ({ id, count: previous.count + 1 }))
  }, [])

  return { selectedId, select, reveal }
}

/** The template the preview renders: the edited values over the loaded template. */
const toPreviewTemplate = (
  template: FormTemplate | Unsaved<FormTemplate>,
  values: TemplateEditorValues,
): FormTemplate => ({
  createdOn: new Date(),
  modifiedOn: new Date(),
  id: 'preview',
  ...template,
  ...values,
})

/**
 * The active tab, and the snapshot of the template the preview shows, taken when it opens. A failed save shows the
 * first error: its section or field selected and scrolled to, or the Properties tab.
 */
export const useEditorTabs = (
  template: FormTemplate | Unsaved<FormTemplate>,
  select: ReturnType<typeof useEditorSelection>['select'],
) => {
  const [tab, setTab] = useState<EditorTab>('fields')
  const [preview, setPreview] = useState<FormTemplate>()

  const changeTab = useCallback(
    (next: EditorTab, form: EditorForm) => {
      if (next === 'preview') setPreview(toPreviewTemplate(template, form.getValues()))
      setTab(next)
    },
    [template],
  )

  const revealError = useCallback(
    (errors: FieldErrors<TemplateEditorValues>, form: EditorForm) => {
      const [firstNodeId] = nodeIdsInError(errors, form.getValues('grids'))
      if (firstNodeId) {
        setTab('fields')
        select(firstNodeId, { scroll: true })
      } else if (hasPropertyErrors(errors)) {
        setTab('properties')
      }
    },
    [select],
  )

  return { tab, changeTab, preview, revealError }
}

/**
 * Validates every section and field on each change of the structure or of an attribute, so the canvas marks the nodes
 * in error as soon as they are; the template's name and properties keep the form's own mode.
 */
export const useGridsValidation = (form: EditorForm) => {
  const { watch, trigger } = form
  useEffect(() => {
    const subscription = watch((_values, { name }) => {
      if (name?.startsWith('grids')) void trigger('grids')
    })
    return () => subscription.unsubscribe()
  }, [watch, trigger])
}
