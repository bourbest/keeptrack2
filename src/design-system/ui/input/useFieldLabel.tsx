import { styled } from '@mui/material'
import { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldConstraints, useFieldConstraints } from '../components/Form/fieldConstraints'
import { useFormAllFieldsOptional } from '../components/Form/FormContainerProvider'
import { FieldSecondaryLabel } from '../typography'

// Keeps the label and its `(optional)` qualifier in ONE inline run, so the two wrap
// together as normal text: the qualifier follows the last word and moves with it.
//
// Deliberately `inline`, not `inline-flex`. A flex row makes the title and the
// qualifier separate items, and rows don't wrap — so a long title wraps *inside its
// own item* while the qualifier sits beside that whole block, detached. Being
// non-atomic inline also means the content shares the parent's line boxes, which is
// what lets FieldGrid's label clamp and `text-wrap: balance` see real lines (an
// atomic inline like inline-flex is one unbreakable box to them). The separating
// space is a text node in the JSX below, since `gap` has no effect on inline layout.
const LabelWithQualifier = styled('span')({
  display: 'inline',
  // eslint-disable-next-line @ds/ui/no-raw-typography-style -- normalize the composed row's line box so the label, `(optional)` qualifier, and any inline Help icon share one baseline; no single typography role spans these mixed children
  lineHeight: 1.35,
  // eslint-disable-next-line @ds/ui/no-raw-typography-style -- pin children (FieldSecondaryLabel, Help) to the same line box as above
  '&& > *': { lineHeight: 1.35 },
})

interface FieldLabel {
  /** The label to render — gains an `(optional)` qualifier when the field is optional. */
  label: ReactNode
  /** Effective required state: explicit prop wins, else schema-derived (see useFieldConstraints). */
  required?: boolean
  /** The raw schema-derived constraints, so callers needing min/max don't re-subscribe. */
  constraints: FieldConstraints
}

/**
 * Resolves a field's label + required state from the schema (via useFieldConstraints).
 *
 * We don't mark required fields with a `*`; instead optional fields are tagged with a
 * muted `(optional)` qualifier (`FieldSecondaryLabel`). The three states:
 *  - `required === true`  → required field, label unchanged.
 *  - `required === false` → schema-known optional → append `(optional)`.
 *  - `required === undefined` (no FormContainer / field not in schema) → label unchanged.
 *
 * An explicit `required` prop on the input always wins over the derived value.
 *
 * Exception: in a query panel (`filters` / `search`) every field is optional by
 * nature (you narrow by whatever you like), so the `(optional)` qualifier is noise
 * and suppressed there — see `FORM_MODES[mode].allFieldsOptional`. `required`
 * itself is unchanged (it stays `false`, so no `aria-required`).
 */
export const useFieldLabel = (name: string, label: ReactNode, requiredProp?: boolean): FieldLabel => {
  const { t } = useTranslation('global')
  const constraints = useFieldConstraints(name)
  const allFieldsOptional = useFormAllFieldsOptional()
  const required = requiredProp ?? constraints.required
  // A query panel's fields are all optional — don't tag each one "(optional)".
  const showOptionalQualifier = required === false && !allFieldsOptional
  const composedLabel =
    label != null && showOptionalQualifier ? (
      <LabelWithQualifier>
        {label} <FieldSecondaryLabel>{t('field.optional')}</FieldSecondaryLabel>
      </LabelWithQualifier>
    ) : (
      label
    )
  return { label: composedLabel, required, constraints }
}
