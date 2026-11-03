import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import type { FormTemplate } from '@src/types/form-template'

/**
 * The templates a report can be made of: active ones, system ones included, sorted by name. Not the client file: no
 * document belongs to it (its report would always be empty); the client list has its own export.
 */
export const reportTemplates = (templates: readonly FormTemplate[], language: string) =>
  templates
    .filter((template) => !template.isArchived && template.id !== CLIENT_FORM_ID)
    .toSorted((a, b) => a.name.localeCompare(b.name, language))
