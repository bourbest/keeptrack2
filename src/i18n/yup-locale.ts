import { setLocale } from 'yup'

/** A yup error message as an i18n reference, translated where it is displayed (see `useFieldError`). */
export interface ValidationMessage {
  key: string
  values?: Record<string, unknown>
}

const message =
  (key: string) =>
  (params: object): ValidationMessage => ({ key: `validation.${key}`, values: params as Record<string, unknown> })

// Applied on import: yup reads its locale when a schema is built, i.e. when schema modules load.
// main.tsx imports this module first for that reason.
setLocale({
  mixed: {
    required: message('required'),
    notType: message('invalid'),
    oneOf: message('invalid'),
  },
  string: {
    email: message('email'),
    min: message('minLength'),
    max: message('maxLength'),
  },
  number: {
    min: message('min'),
    max: message('max'),
    integer: message('integer'),
  },
  date: {
    min: message('dateMin'),
    max: message('dateMax'),
  },
})
