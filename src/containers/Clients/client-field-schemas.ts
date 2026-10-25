import type { ValidationMessage } from '@src/i18n/yup-locale'
import { string } from 'yup'

// Rules of @if/frontend-core (`validCanadianPhone`, `email`). The phone also takes an extension (`poste 12`, `#12`,
// `ext. 12`): the client template has no extension field, and the old app's `isPhone` allowed one.

const PHONE = /^(1-?)?[2-9]\d{2}-?\d{3}-?\d{4}(\s*(#|poste|p\.|ext\.?|x)\s*\d{1,10})?$/i

/** Unlike yup's (the HTML spec), the domain needs a dot: `jean@hotmail` is a typo here, not an intranet address. */
const EMAIL =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/

const phone = string().matches(PHONE, {
  message: { key: 'validation.phone' } satisfies ValidationMessage,
  excludeEmptyString: true,
})

/** Format rules of the client template's system fields, added to the generated schema (`TemplateForm`). */
export const clientFieldSchemas = {
  email: string().matches(EMAIL, {
    message: { key: 'validation.email' } satisfies ValidationMessage,
    excludeEmptyString: true,
  }),
  'mainPhoneNumber.value': phone,
  'alternatePhoneNumber.value': phone,
}
