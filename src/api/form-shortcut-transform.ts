import type { Unsaved } from '@src/types/common'
import type { FormShortcut } from '@src/types/form-shortcut'
import { passthroughOf, toDate, withoutReserved, type DtoRecord } from './dto'

export interface FormShortcutDto extends DtoRecord {
  id?: string
  formTemplateId: string
  labels: { fr: string; en: string }
  isArchived?: boolean
  createdOn?: string
  modifiedOn?: string
}

const SHORTCUT_KEYS = ['id', 'formTemplateId', 'labels', 'isArchived', 'createdOn', 'modifiedOn']

export const toFormShortcut = (dto: FormShortcutDto): FormShortcut => ({
  id: String(dto.id),
  formTemplateId: dto.formTemplateId,
  labels: dto.labels,
  isArchived: dto.isArchived === true,
  createdOn: toDate(String(dto.createdOn)),
  modifiedOn: toDate(String(dto.modifiedOn)),
  passthrough: passthroughOf(dto, SHORTCUT_KEYS),
})

export const toFormShortcutDto = (shortcut: FormShortcut | Unsaved<FormShortcut>): FormShortcutDto => ({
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
