import type { FormTemplate } from '@src/types/form-template'

/** Case and accents ignored, like the server's search. */
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()

/**
 * The list's templates: the view (active or archived), the name starting with `search`, sorted by name. The server
 * neither sorts templates by name nor pages them usefully; there are a few dozen.
 */
export const filterTemplates = (
  templates: readonly FormTemplate[],
  { search, archived }: { search: string; archived: boolean },
  language: string,
) => {
  const prefix = normalize(search)
  return templates
    .filter((template) => template.isArchived === archived && normalize(template.name).startsWith(prefix))
    .toSorted((a, b) => a.name.localeCompare(b.name, language))
}
