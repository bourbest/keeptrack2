import { toLocalDate, type DateOnly } from '@src/types/date-only'
import { format } from 'date-fns'
import { enCA, frCA } from 'date-fns/locale'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

/** Formats a day in the app's language: "25 oct. 2026", "Oct 25, 2026". */
export const useFormatDay = () => {
  const { i18n } = useTranslation()
  const locale = i18n.resolvedLanguage === 'en' ? enCA : frCA
  return useCallback((day: DateOnly) => format(toLocalDate(day), 'PP', { locale }), [locale])
}
