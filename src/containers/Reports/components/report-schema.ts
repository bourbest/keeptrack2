import type { ValidationMessage } from '@src/i18n/yup-locale'
import { isDateOnly, toDateOnly, type DateOnly } from '@src/types/date-only'
import * as yup from 'yup'

const TO_BEFORE_FROM = { key: 'reports.errors.toBeforeFrom' } satisfies ValidationMessage

/** The calendar year of `now`, in the browser's time zone: the old app's default period. */
export const currentYearPeriod = (now = new Date()) => {
  const year = now.getFullYear()
  return { fromDate: toDateOnly(new Date(year, 0, 1)), toDate: toDateOnly(new Date(year, 11, 31)) }
}

const day = () =>
  yup
    .mixed<DateOnly>((value): value is DateOnly => isDateOnly(value))
    .nullable()
    .required()

export const reportSchema = yup.object({
  formTemplateId: yup.string().required().default(''),
  fromDate: day().default(() => currentYearPeriod().fromDate),
  toDate: day()
    .default(() => currentYearPeriod().toDate)
    .test('after-from', TO_BEFORE_FROM, function (value) {
      const { fromDate } = this.parent as { fromDate: DateOnly | null }
      return !fromDate || !value || value >= fromDate
    }),
  excludeIncompleteDocuments: yup.boolean().required().default(false),
})

export type ReportSchemaType = yup.InferType<typeof reportSchema>
