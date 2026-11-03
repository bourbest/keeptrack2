import { EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import { toDateOnly, type DateOnly } from '@src/types/date-only'
import type { FormTemplate } from '@src/types/form-template'

/** Notes, documents and files: the most recent day first, then the most recently created (a stable order). */
export const byDocumentDateDesc = (
  a: { documentDate: DateOnly; createdOn: Date },
  b: { documentDate: DateOnly; createdOn: Date },
) => b.documentDate.localeCompare(a.documentDate) || b.createdOn.getTime() - a.createdOn.getTime()

/** The templates a client file creates documents from: linked to a client, not archived, without the evolution note. */
export const getCreatableTemplates = (templates: readonly FormTemplate[], language: string) =>
  templates
    .filter(
      (template) =>
        !template.isArchived && template.clientLink === 'mandatory' && template.id !== EVOLUTIVE_NOTE_FORM_ID,
    )
    .toSorted((a, b) => a.name.localeCompare(b.name, language))

// What the browser shows by itself in a tab. No SVG nor HTML: opened from a blob URL, they would run in the app's
// origin.
const PREVIEW_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  txt: 'text/plain',
}

/** The type to open a file with in a tab, by its name's extension; `null` when it is downloaded instead. */
export const getPreviewType = (fileName: string): string | null => {
  const extension = fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase() : ''
  return PREVIEW_TYPES[extension] ?? null
}

/** A file about to be sent: its own name and the local day it was last modified. */
export const getUploadDefaults = (file: Pick<File, 'name' | 'lastModified'>) => ({
  name: file.name,
  documentDate: toDateOnly(new Date(file.lastModified)),
})

/** Whether `candidateId` can be linked to `clientId`: not the file itself, not already linked. */
export const isLinkable = (candidateId: string, clientId: string, linkedIds: ReadonlySet<string>) =>
  candidateId !== clientId && !linkedIds.has(candidateId)
