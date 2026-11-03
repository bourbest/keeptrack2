import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import { useGetFormTemplate } from '@src/api/form-template-api'
import { useLanguage } from '@src/form-engine/useLabel'
import { useCallback } from 'react'

/**
 * The label of a choice stored in a client value (`clientTypeId`, `gender`, `mainPhoneNumber.messageOption`…), from
 * the client template in the app's language; `''` while the template loads or for an unknown id.
 */
export const useClientChoiceLabel = () => {
  const { data: template } = useGetFormTemplate(CLIENT_FORM_ID)
  const language = useLanguage()

  return useCallback(
    (fieldId: string, choiceId: string) => {
      const field = template?.grids.flatMap((grid) => grid.fields).find((candidate) => candidate.id === fieldId)
      const choice =
        field && 'choices' in field ? field.choices.find((candidate) => candidate.id === choiceId) : undefined
      return choice?.labels[language] ?? ''
    },
    [template, language],
  )
}
