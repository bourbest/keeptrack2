import type { Unsaved } from '@src/types/common'
import type { FormShortcut } from '@src/types/form-shortcut'
import { isPageError } from '@src/errors/http-error'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toItems, type PageDto } from './dto'
import { toFormShortcut, toFormShortcutDto, type FormShortcutDto } from './form-shortcut-transform'
import { http } from './http'
import { formShortcutQueryKeys } from './query-keys'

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
