import type { Unsaved } from '@src/types/common'
import type { FormShortcut } from '@src/types/form-shortcut'
import { isPageError } from '@src/errors/http-error'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { passthroughOf, toDate, toItems, withoutReserved, type DtoRecord, type PageDto } from './dto'
import { http } from './http'
import { formShortcutQueryKeys } from './query-keys'

interface FormShortcutDto extends DtoRecord {
  id?: string
  formTemplateId: string
  labels: { fr: string; en: string }
  isArchived?: boolean
  createdOn?: string
  modifiedOn?: string
}

const SHORTCUT_KEYS = ['id', 'formTemplateId', 'labels', 'isArchived', 'createdOn', 'modifiedOn']

const toFormShortcut = (dto: FormShortcutDto): FormShortcut => ({
  id: String(dto.id),
  formTemplateId: dto.formTemplateId,
  labels: dto.labels,
  isArchived: dto.isArchived === true,
  createdOn: toDate(String(dto.createdOn)),
  modifiedOn: toDate(String(dto.modifiedOn)),
  passthrough: passthroughOf(dto, SHORTCUT_KEYS),
})

const toFormShortcutDto = (shortcut: FormShortcut | Unsaved<FormShortcut>): FormShortcutDto => ({
  ...withoutReserved(shortcut.passthrough),
  ...('id' in shortcut && {
    id: shortcut.id,
    createdOn: shortcut.createdOn.toISOString(),
    modifiedOn: shortcut.modifiedOn.toISOString(),
  }),
  formTemplateId: shortcut.formTemplateId,
  labels: shortcut.labels,
  isArchived: shortcut.isArchived,
})

const saveFormShortcut = async (shortcut: FormShortcut | Unsaved<FormShortcut>) => {
  const dto = toFormShortcutDto(shortcut)
  return toFormShortcut(
    'id' in shortcut
      ? await http.put<FormShortcutDto>(`/form-shortcuts/${shortcut.id}`, dto)
      : await http.post<FormShortcutDto>('/form-shortcuts', dto),
  )
}

/** Every shortcut (the navigation shows them to every account). */
export const useGetFormShortcuts = () =>
  useQuery({
    queryKey: formShortcutQueryKeys.list(),
    queryFn: async ({ signal }) =>
      toItems(await http.get<PageDto<FormShortcutDto>>('/form-shortcuts', { signal }), toFormShortcut),
  })

export const useGetFormShortcut = (formShortcutId: string) =>
  useQuery({
    queryKey: formShortcutQueryKeys.item(formShortcutId),
    queryFn: async ({ signal }) =>
      toFormShortcut(await http.get<FormShortcutDto>(`/form-shortcuts/${formShortcutId}`, { signal })),
    throwOnError: isPageError,
  })

/** The target template must exist and not be archived (checked by the server on creation). */
export const useSaveFormShortcut = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: saveFormShortcut,
    meta: { inlineError: true },
    onSuccess: async (shortcut) => {
      queryClient.setQueryData(formShortcutQueryKeys.item(shortcut.id), shortcut)
      await queryClient.invalidateQueries({ queryKey: formShortcutQueryKeys.list() })
    },
  })
}

export const useDeleteFormShortcuts = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (formShortcutIds: string[]) => http.delete('/form-shortcuts', formShortcutIds),
    meta: { success: 'formShortcuts.deleted' },
    onSuccess: (_data, formShortcutIds) => {
      for (const id of formShortcutIds) queryClient.removeQueries({ queryKey: formShortcutQueryKeys.item(id) })
      return queryClient.invalidateQueries({ queryKey: formShortcutQueryKeys.list() })
    },
  })
}
