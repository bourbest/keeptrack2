import { useGetFormTemplates } from '@src/api/form-template-api'
import { useCallback } from 'react'
import { useSearchParams } from 'react-router'

/** The templates, archived included, and the one picked in `?template=` (the first by default). */
export const useBenchTemplate = () => {
  const { data: templates = [], isPending, error } = useGetFormTemplates({ includeArchived: true })
  const [searchParams, setSearchParams] = useSearchParams()
  const templateId = searchParams.get('template')
  const template = templates.find((t) => t.id === templateId) ?? templates[0]

  const select = useCallback(
    (id: string) =>
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          next.set('template', id)
          return next
        },
        { replace: true },
      ),
    [setSearchParams],
  )

  return { templates, template, isPending, error, select }
}
