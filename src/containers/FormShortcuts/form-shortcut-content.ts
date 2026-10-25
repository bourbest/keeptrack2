import type { FormShortcut } from '@src/types/form-shortcut'
import type { FormTemplate } from '@src/types/form-template'

/**
 * The templates a shortcut may point to: not archived, not marked `preventShortcut`, not already the target of another
 * shortcut; sorted by name. The edited shortcut's own template always stays, even archived since.
 */
export const getShortcutTemplates = (
  templates: readonly FormTemplate[],
  shortcuts: readonly FormShortcut[],
  shortcut: FormShortcut | undefined,
  language: string,
) => {
  const takenIds = new Set(shortcuts.filter((other) => other.id !== shortcut?.id).map((other) => other.formTemplateId))
  return templates
    .filter(
      (template) =>
        template.id === shortcut?.formTemplateId ||
        (!template.isArchived && !template.preventShortcut && !takenIds.has(template.id)),
    )
    .toSorted((a, b) => a.name.localeCompare(b.name, language))
}
