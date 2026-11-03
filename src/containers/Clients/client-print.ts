import { EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import type { ClientDocument } from '@src/types/client-document'
import type { FormTemplate } from '@src/types/form-template'
import { byDocumentDateDesc } from './client-content'

/** The documents of one template, the most recent first. */
export interface PrintGroup {
  formId: string
  /** Undefined when the template is not found (deleted): the page prints a fallback title. */
  template: FormTemplate | undefined
  documents: ClientDocument[]
}

/**
 * What the client file's print shows: the evolution notes, the most recent first, then the other documents grouped by
 * template, the group whose latest document is the most recent first.
 */
export const getPrintSections = (documents: readonly ClientDocument[], templates: readonly FormTemplate[]) => {
  const sorted = documents.toSorted(byDocumentDateDesc)
  const notes = sorted.filter((document) => document.formId === EVOLUTIVE_NOTE_FORM_ID)
  // Sorted first: groups come in the order of their first (most recent) document, documents stay sorted.
  const groups = new Map<string, PrintGroup>()
  for (const document of sorted) {
    if (document.formId === EVOLUTIVE_NOTE_FORM_ID) continue
    const group = groups.get(document.formId)
    if (group) group.documents.push(document)
    else
      groups.set(document.formId, {
        formId: document.formId,
        template: templates.find((template) => template.id === document.formId),
        documents: [document],
      })
  }
  return { notes, groups: [...groups.values()] }
}
