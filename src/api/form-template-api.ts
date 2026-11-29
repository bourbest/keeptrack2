import { isPageError } from '@src/errors/http-error'
import type { Unsaved } from '@src/types/common'
import type { FormTemplate } from '@src/types/form-template'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toItems, type PageDto } from './dto'
import { toFormTemplate, toFormTemplateDto, type FormTemplateDto } from './form-template-transform'
import { http } from './http'
import { formShortcutQueryKeys, formTemplateQueryKeys } from './query-keys'

const getFormTemplates = async (includeArchived: boolean, signal: AbortSignal) =>
  toItems(
    await http.get<PageDto<FormTemplateDto>>('/form-templates', { query: { includeArchived }, signal }),
    toFormTemplate,
  )

const saveFormTemplate = async (template: FormTemplate | Unsaved<FormTemplate>) => {
  const dto = toFormTemplateDto(template)
  return toFormTemplate(
    'id' in template
      ? await http.put<FormTemplateDto>(`/form-templates/${template.id}`, dto)
      : await http.post<FormTemplateDto>('/form-templates', dto),
  )
}

/** Every template, system ones included; archived ones only when asked. */
export const useGetFormTemplates = ({ includeArchived = false } = {}) =>
  useQuery({
    queryKey: formTemplateQueryKeys.list({ includeArchived }),
    queryFn: ({ signal }) => getFormTemplates(includeArchived, signal),
  })

export const useGetFormTemplate = (formTemplateId: string | undefined) =>
  useQuery({
    queryKey: formTemplateQueryKeys.item(formTemplateId ?? ''),
    queryFn: async ({ signal }) =>
      toFormTemplate(await http.get<FormTemplateDto>(`/form-templates/${formTemplateId}`, { signal })),
    enabled: !!formTemplateId,
    throwOnError: isPageError,
  })

/** Creates the template without `id`, updates it otherwise. */
export const useSaveFormTemplate = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: saveFormTemplate,
    meta: { inlineError: true },
    onSuccess: async (template) => {
      queryClient.setQueryData(formTemplateQueryKeys.item(template.id), template)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: formTemplateQueryKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: formShortcutQueryKeys.list() }),
      ])
    },
  })
}

const useSetFormTemplatesArchived = (action: 'archive' | 'restore') => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (formTemplateIds: string[]) => http.post<void>(`/form-templates/${action}`, formTemplateIds),
    meta: { success: action === 'archive' ? 'formTemplates.archived' : 'formTemplates.restored' },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: formTemplateQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: formShortcutQueryKeys.list() }),
      ]),
  })
}

export const useArchiveFormTemplates = () => useSetFormTemplatesArchived('archive')

export const useRestoreFormTemplates = () => useSetFormTemplatesArchived('restore')
