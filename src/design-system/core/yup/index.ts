import * as yup from 'yup'
import { addDays, DateOnly, format, isValid, parseISO, subYears } from '../date'
import { t } from '../i18n'
import { EProvince, getMinimumAgeRequirementByStateIso } from '../types'
import { decimalToPercent, formatPercentage } from '../utils/number'
import { isValidSIN } from './_util'

// We intentionally override two of yup's exported factories below (`string`,
// `boolean`). An explicit named export takes precedence over a star-export of the
// same name at runtime and in TypeScript, but `import-x/export` still flags the
// pair as a duplicate — suppress it here since the override is deliberate.
// eslint-disable-next-line import-x/export
export * from 'yup'

/* =================== CUSTOM METHODS =================== */

yup.addMethod<yup.StringSchema>(yup.string, 'emptyToNull', function () {
  return this.transform(function (value: string | null | undefined) {
    return value?.trim() || null
  })
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type UniqueMapper = (a: any) => string | number

yup.addMethod(yup.array, 'unique', function (mapper?: UniqueMapper, message?: yup.Message) {
  const m = mapper ?? ((a) => a as string | number)
  return this.test('unique', message ?? (() => t('array.unique', { ns: 'validation' })), function (list) {
    return !list?.length || list.length === new Set(list.map(m)).size
  })
})

yup.addMethod<yup.StringSchema>(
  yup.string,
  'validAgeRequirement',
  function (this: yup.StringSchema, ref: yup.Reference<EProvince | null | undefined>, message?: yup.Message) {
    return this.test(
      'test-validAgeRequirement',
      message ?? (() => t('custom.ageRequirement', { ns: 'validation' })),
      function (value) {
        const stateIso = this.resolve(ref)
        const legalAge = getMinimumAgeRequirementByStateIso(stateIso)

        return !value || new Date(value) <= subYears(new Date(), legalAge)
      },
    )
  },
)

yup.addMethod<yup.StringSchema>(
  yup.string,
  'validProvinceRequirement',
  function (
    this: yup.StringSchema,
    birthDateRef: yup.Reference<string | null | undefined> | string | null | undefined,
    message?: yup.Message,
  ) {
    return this.test(
      'test-validProvinceRequirement',
      message ?? (() => t('custom.ageRequirement', { ns: 'validation' })),
      function (value) {
        const birthDate = this.resolve(birthDateRef)
        if (!birthDate || !value) return true

        const legalAge = getMinimumAgeRequirementByStateIso(value as EProvince)
        return new Date(birthDate) <= subYears(new Date(), legalAge)
      },
    )
  },
)

yup.addMethod<yup.StringSchema>(yup.string, 'validDate', function (message?: yup.Message) {
  return this.test('test-validDate', message ?? (() => t('custom.date', { ns: 'validation' })), function (value) {
    return !value || isValid(parseISO(value))
  })
})

yup.addMethod<yup.StringSchema>(yup.string, 'dateOnly', function (message?: yup.Message) {
  return this.test('test-validDate', message ?? (() => t('custom.date', { ns: 'validation' })), function (value) {
    return !value || isValid(parseISO(value))
  }).transform(function (value: string) {
    if (!value) return null
    return format(parseISO(value), 'yyyy-MM-dd')
  })
})

yup.addMethod<yup.StringSchema>(yup.string, 'validPhoneExtension', function (message?: yup.Message) {
  return this.test(
    'test-validPhoneExtension',
    message ?? (() => t('custom.extension', { ns: 'validation' })),
    function (value) {
      return !value || new RegExp('^[0-9]{1,10}$').test(value)
    },
  )
})

yup.addMethod<yup.StringSchema>(yup.string, 'validCanadianPhone', function (message?: yup.Message) {
  return this.test(
    'test-validCanadianPhone',
    message ?? (() => t('custom.phone', { ns: 'validation' })),
    function (value) {
      return !value || new RegExp('^([1][-]?)?[2-9][0-9]{2}[-]?[0-9]{3}[-]?[0-9]{4}$').test(value)
    },
  )
})

yup.addMethod<yup.StringSchema>(yup.string, 'validCanadianPostalCode', function (message?: yup.Message) {
  return this.test(
    'test-PostalCode-type',
    message ?? (() => t('custom.postalCode', { ns: 'validation' })),
    function (value) {
      return (
        !value ||
        new RegExp('^[ABCEGHJKLMNPRSTVXY][0-9][ABCEGHJKLMNPRSTVWXYZ] ?[0-9][ABCEGHJKLMNPRSTVWXYZ][0-9]$').test(
          value.toUpperCase(),
        )
      )
    },
  )
})

yup.addMethod<yup.StringSchema>(yup.string, 'validSIN', function (message?: yup.Message) {
  return this.test('test-validSIN', message ?? (() => t('custom.sin', { ns: 'validation' })), function (value) {
    return !value || isValidSIN(value)
  })
})

yup.addMethod<yup.StringSchema>(yup.string, 'validCharacters', function (message?: yup.Message) {
  return this.matches(
    /^[^0-9_!\u00A1?\u00F7?\u00BF/+=@#$%\u02C6&*(){}|~<>;":[]*$/,
    message ?? (() => t('custom.illegalCharacters', { ns: 'validation' })),
  )
})

// yup's own numeric `min`/`max` treat an *unresolved* bound as a violation —
// `11000 <= undefined` is false — so a rule pointed at a sibling reports before
// that sibling is filled, with "must be less than or equal to undefined" as the
// message. Skip instead, which is what this package's other two bounded schemas
// (`percent()`, `dateOnly()`) have always done; a literal bound is unaffected.
// Recording the bound in `params` (as yup's own does) is also what keeps a
// ref-based rule visible to `describe()`, and so to the form's cross-field
// re-validation graph — a `.when()` gate would hide it there.
const numericBound = (kind: 'min' | 'max') =>
  function (this: yup.NumberSchema, bound: number | yup.Reference<number>, message?: yup.Message) {
    return this.test({
      name: kind,
      message: message ?? ((params: Record<string, unknown>) => t(`number.${kind}`, { ...params, ns: 'validation' })),
      params: { [kind]: bound },
      test(this: yup.TestContext, value: unknown) {
        if (value == null) return true
        const resolved = this.resolve(bound) as number | null | undefined
        if (resolved == null) return true
        if (kind === 'min' ? (value as number) >= resolved : (value as number) <= resolved) return true
        // Re-stamp the resolved bound so a ref-based message reads as a number
        // rather than interpolating the Reference object.
        return this.createError({ params: { [kind]: resolved } })
      },
    })
  }

yup.addMethod<yup.NumberSchema>(yup.number, 'min', numericBound('min'))
yup.addMethod<yup.NumberSchema>(yup.number, 'max', numericBound('max'))

yup.addMethod<yup.NumberSchema>(yup.number, 'validPercent', function (message?: yup.Message) {
  return this.test('test-validPercent', message ?? (() => t('custom.percent', { ns: 'validation' })), function (value) {
    if (!value) return true
    const dot = value.toString().replace(',', '.').indexOf('.')
    const decimal = value.toString().substring(dot)
    if (dot === -1) return true
    if (decimal.length <= 3) return true
    return false
  })
})

yup.addMethod(yup.string, 'email', function (message?: yup.Message) {
  return this.matches(
    /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/,
    {
      message: message ?? (() => t('string.email', { ns: 'validation' })),
      excludeEmptyString: true,
    },
  )
})
/* =================== CUSTOM SCHEMAS =================== */

export const text = () => yup.string().nullable().defined().emptyToNull().default(null)

/** @deprecated Use `text()` instead. */
// eslint-disable-next-line import-x/export -- deliberate override of yup's `string`
export const string = () => yup.string()

// `boolean()` / `bool` (yup alias) bake in the checkbox `.default(false)`.
// eslint-disable-next-line import-x/export -- deliberate override of yup's `boolean`
export const boolean = () => yup.boolean().default(false)
// eslint-disable-next-line import-x/export -- deliberate override of yup's `bool`
export const bool = boolean

export const double = () =>
  yup
    .number()
    .transform((_, oriVal) => {
      if (oriVal === '' || oriVal === null || oriVal === undefined) {
        return null
      }
      const x = typeof oriVal === 'string' ? Number(oriVal.replace(',', '.')) : (oriVal as number)
      if (Number.isFinite(x)) return Math.round(x * 100) / 100
      return NaN
    })
    .default(null)
    .nullable()
    .typeError(() => t('mixed.default', { ns: 'validation' }))

export const integer = () =>
  yup
    .number()
    .transform((_, val) => {
      if (val === '' || val === null || val === undefined) return null
      if (typeof val === 'string' && val.trim() === '') return NaN
      const n = Number(val)
      if (Number.isInteger(n)) return n
      return NaN
    })
    .default(null)
    .nullable()
    .typeError(() => t('mixed.default', { ns: 'validation' }))

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export const numberEnum = <T extends {}>(oneOf?: (string | T)[]) => {
  let ret = yup
    .mixed<T>()
    .transform((_, val) => {
      if (val === '' || val === null || val === undefined) return null
      if (typeof val === 'string' && val.trim() === '') return NaN
      const n = Number(val)
      if (Number.isInteger(n)) return n
      return NaN
    })
    .nullable()

  if (oneOf) ret = ret.oneOf(oneOf as (yup.Defined<T> | null)[])
  return ret.typeError(() => t('mixed.default', { ns: 'validation' }))
}

// Normalize a resolved min/max bound to a clean `yyyy-MM-dd` string for the error
// message. The bound reaches the message function already resolved by yup, but it can
// be a DateOnly, a native Date (e.g. when a sibling ref resolves against an uncast
// parent during single-field validation), or a date string. Coercing it here means the
// interpolated message never depends on i18next stringifying a Date object, which is
// what otherwise produced a raw `Mon Jan 15 2024 ... GMT-0500` (or an empty value).
const formatDateBound = (bound: DateOnly | Date | string | null | undefined): string | undefined => {
  if (bound == null) return undefined
  try {
    const dateOnly = bound instanceof DateOnly ? bound : new DateOnly(bound)
    return isNaN(dateOnly.getTime()) ? undefined : dateOnly.toString()
  } catch {
    return undefined
  }
}

// Options for `dateOnly().min(...)` / `.max(...)`. `offsetDays` shifts the resolved
// bound by N days (positive = later, negative = earlier) before comparing — so
// `.min(yup.ref('startDate'), { offsetDays: 1 })` requires the value to be at least
// one day *after* `startDate`. The shift applies to whatever the bound resolves to,
// whether that's a static date or a sibling ref.
export interface DateBoundOptions {
  offsetDays?: number
  message?: yup.Message
}

// The min/max second argument stays backward compatible: a bare `yup.Message`
// (string, function, or `{ key, values }`) is treated as the message; an options
// object (carrying `offsetDays` and/or `message`) opts into the offset behavior.
const resolveDateBoundArg = (arg?: yup.Message | DateBoundOptions): { offsetDays?: number; message?: yup.Message } => {
  if (arg != null && typeof arg === 'object' && !Array.isArray(arg) && ('offsetDays' in arg || 'message' in arg)) {
    const options = arg as DateBoundOptions
    return { offsetDays: options.offsetDays, message: options.message }
  }
  return { message: arg as yup.Message | undefined }
}

export const dateOnly = (): yup.DateOnlySchema => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const createSchema = (baseSchema: any): yup.DateOnlySchema => {
    // Add min method
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    baseSchema.min = function (
      minDate: DateOnly | Date | yup.Reference<DateOnly | Date>,
      messageOrOptions?: yup.Message | DateBoundOptions,
    ) {
      const { offsetDays, message } = resolveDateBoundArg(messageOrOptions)
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      const newSchema = this.test({
        name: 'min-date',
        message:
          message ??
          (({ min }: { min?: DateOnly | Date }) => t('date.min', { min: formatDateBound(min), ns: 'validation' })),
        // Record the bound so it's visible to `describe()` (drives the date picker's
        // minDate via useFieldConstraints). A static bound stays as-is; a ref is
        // resolved by `describe({ value })` to the raw sibling value. The offset rides
        // along as its own param so the picker can shift whichever it gets — yup
        // can't shift the value it resolves for us.
        params: { min: minDate, minOffsetDays: offsetDays },
        test(this: yup.TestContext, value: unknown) {
          if (!value) return true

          const min = this.resolve(minDate) as DateOnly | Date | null | undefined
          if (min == null) return true

          // Type guard for DateOnly
          if (!(value instanceof DateOnly)) return false

          try {
            const base = min instanceof DateOnly ? min : new DateOnly(min)
            const effectiveMin = offsetDays ? new DateOnly(addDays(base, offsetDays)) : base
            if (value >= effectiveMin) return true
            // Re-stamp the bound so a ref-based message reflects the offset too.
            return this.createError({ params: { min: effectiveMin } })
          } catch {
            return false
          }
        },
      })
      return createSchema(newSchema)
    }

    // Add max method
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    baseSchema.max = function (
      maxDate: DateOnly | Date | yup.Reference<DateOnly | Date>,
      messageOrOptions?: yup.Message | DateBoundOptions,
    ) {
      const { offsetDays, message } = resolveDateBoundArg(messageOrOptions)
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      const newSchema = this.test({
        name: 'max-date',
        message:
          message ??
          (({ max }: { max?: DateOnly | Date }) => t('date.max', { max: formatDateBound(max), ns: 'validation' })),
        // Record the bound so it's visible to `describe()` (drives the date picker's
        // maxDate via useFieldConstraints). A static bound stays as-is; a ref is
        // resolved by `describe({ value })` to the raw sibling value. The offset rides
        // along as its own param so the picker can shift whichever it gets — yup
        // can't shift the value it resolves for us.
        params: { max: maxDate, maxOffsetDays: offsetDays },
        test(this: yup.TestContext, value: unknown) {
          if (!value) return true

          const max = this.resolve(maxDate) as DateOnly | Date | null | undefined
          if (max == null) return true

          // Type guard for DateOnly
          if (!(value instanceof DateOnly)) return false

          try {
            const base = max instanceof DateOnly ? max : new DateOnly(max)
            const effectiveMax = offsetDays ? new DateOnly(addDays(base, offsetDays)) : base
            if (value <= effectiveMax) return true
            // Re-stamp the bound so a ref-based message reflects the offset too.
            return this.createError({ params: { max: effectiveMax } })
          } catch {
            return false
          }
        },
      })
      return createSchema(newSchema)
    }

    // Province-based age-of-majority check — the DateOnly twin of the StringSchema
    // `validAgeRequirement`. The predicate is identical (DateOnly is a `Date`
    // subclass, so `new Date(value)` and the `subYears` comparison work as-is); it
    // exists here so a `yup.dateOnly()` field (e.g. an applicant birth date migrated
    // off `text().validDate()`) keeps the regulated eligibility rule.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    baseSchema.validAgeRequirement = function (
      ref: yup.Reference<EProvince | null | undefined>,
      message?: yup.Message,
    ) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      const newSchema = this.test(
        'test-validAgeRequirement',
        message ?? (() => t('custom.ageRequirement', { ns: 'validation' })),
        function (this: yup.TestContext, value: unknown) {
          const stateIso = this.resolve(ref)
          const legalAge = getMinimumAgeRequirementByStateIso(stateIso)
          return !value || new Date(value as Date) <= subYears(new Date(), legalAge)
        },
      )
      return createSchema(newSchema)
    }

    // Intercept all mixed schema methods that return new schema instances
    const methodsToIntercept = [
      'required',
      'optional',
      'nullable',
      'defined',
      'notRequired',
      'default',
      'transform',
      'test',
    ]

    methodsToIntercept.forEach((methodName) => {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment
      const originalMethod = baseSchema[methodName]
      if (typeof originalMethod === 'function') {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        baseSchema[methodName] = function (...args: unknown[]) {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
          const result = originalMethod.apply(this, args)
          return createSchema(result)
        }
      }
    })

    // Special handling for when() method - need to wrap callback schemas
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment
    const originalWhen = baseSchema.when
    if (typeof originalWhen === 'function') {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      baseSchema.when = function (condition: unknown, options: unknown) {
        // If options is an object with then/otherwise callbacks, wrap them
        if (options && typeof options === 'object' && !Array.isArray(options)) {
          const wrappedOptions = { ...options } as Record<string, unknown>

          // Wrap 'then' callback if it exists
          if (typeof wrappedOptions.then === 'function') {
            const originalThen = wrappedOptions.then as (schema: unknown) => unknown
            wrappedOptions.then = (schema: unknown) => {
              const enhancedSchema = createSchema(schema)
              return originalThen(enhancedSchema)
            }
          }

          // Wrap 'otherwise' callback if it exists
          if (typeof wrappedOptions.otherwise === 'function') {
            const originalOtherwise = wrappedOptions.otherwise as (schema: unknown) => unknown
            wrappedOptions.otherwise = (schema: unknown) => {
              const enhancedSchema = createSchema(schema)
              return originalOtherwise(enhancedSchema)
            }
          }

          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
          const result = originalWhen.call(this, condition, wrappedOptions)
          return createSchema(result)
        }

        // Fallback for other when() usage patterns
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
        const result = originalWhen.call(this, condition, options)
        return createSchema(result)
      }
    }

    return baseSchema as yup.DateOnlySchema
  }

  const schema = yup
    .mixed<DateOnly>()
    .transform((val: Date | DateOnly | string | number | null | undefined) => {
      if (!val) return val
      if (val instanceof DateOnly) return val
      if (val instanceof Date) return new DateOnly(val)
      const coerced = new DateOnly(val)
      return isNaN(coerced.getTime()) ? val : coerced
    })
    .test(
      'test-validDate',
      () => t('custom.date', { ns: 'validation' }),
      function (value) {
        if (!value) return true
        // Check if the DateOnly is actually a valid date
        return value instanceof DateOnly && !isNaN(value.getTime())
      },
    )
    .typeError(() => t('custom.date', { ns: 'validation' }))

  return createSchema(schema)
}

// See docs/validation.md ("percent()") for behaviour and rationale.
const formatPercentBound = (b: number | null | undefined): string | undefined =>
  b == null ? undefined : `${formatPercentage(decimalToPercent(b))} %`

export const percent = (): yup.NumberSchema => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const createSchema = (baseSchema: any): yup.NumberSchema => {
    // Add min method
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    baseSchema.min = function (min: number | yup.Reference<number>, message?: yup.Message) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      const newSchema = this.test({
        name: 'percent-min',
        message:
          message ??
          (({ min }: { min?: number }) => t('number.min', { min: formatPercentBound(min), ns: 'validation' })),
        // Record the raw bound for describe()/useFieldConstraints; on failure re-stamp the
        // resolved bound so a ref-based message (e.g. $maxRebate) formats its real value.
        params: { min },
        test(this: yup.TestContext, value: unknown) {
          if (value === null || value === undefined) return true
          const resolved = this.resolve(min) as number | null | undefined
          if (resolved === null || resolved === undefined) return true
          if ((value as number) >= resolved) return true
          return this.createError({ params: { min: resolved } })
        },
      })
      return createSchema(newSchema)
    }

    // Add max method
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    baseSchema.max = function (max: number | yup.Reference<number>, message?: yup.Message) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      const newSchema = this.test({
        name: 'percent-max',
        message:
          message ??
          (({ max }: { max?: number }) => t('number.max', { max: formatPercentBound(max), ns: 'validation' })),
        params: { max },
        test(this: yup.TestContext, value: unknown) {
          if (value === null || value === undefined) return true
          const resolved = this.resolve(max) as number | null | undefined
          if (resolved === null || resolved === undefined) return true
          if ((value as number) <= resolved) return true
          return this.createError({ params: { max: resolved } })
        },
      })
      return createSchema(newSchema)
    }

    // Intercept all number schema methods that return new schema instances
    const methodsToIntercept = [
      'required',
      'optional',
      'nullable',
      'defined',
      'notRequired',
      'default',
      'transform',
      'test',
    ]

    methodsToIntercept.forEach((methodName) => {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment
      const originalMethod = baseSchema[methodName]
      if (typeof originalMethod === 'function') {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        baseSchema[methodName] = function (...args: unknown[]) {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
          const result = originalMethod.apply(this, args)
          return createSchema(result)
        }
      }
    })

    // Special handling for when() method - need to wrap callback schemas
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment
    const originalWhen = baseSchema.when
    if (typeof originalWhen === 'function') {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      baseSchema.when = function (condition: unknown, options: unknown) {
        // If options is an object with then/otherwise callbacks, wrap them
        if (options && typeof options === 'object' && !Array.isArray(options)) {
          const wrappedOptions = { ...options } as Record<string, unknown>

          // Wrap 'then' callback if it exists
          if (typeof wrappedOptions.then === 'function') {
            const originalThen = wrappedOptions.then as (schema: unknown) => unknown
            wrappedOptions.then = (schema: unknown) => {
              const enhancedSchema = createSchema(schema)
              return originalThen(enhancedSchema)
            }
          }

          // Wrap 'otherwise' callback if it exists
          if (typeof wrappedOptions.otherwise === 'function') {
            const originalOtherwise = wrappedOptions.otherwise as (schema: unknown) => unknown
            wrappedOptions.otherwise = (schema: unknown) => {
              const enhancedSchema = createSchema(schema)
              return originalOtherwise(enhancedSchema)
            }
          }

          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
          const result = originalWhen.call(this, condition, wrappedOptions)
          return createSchema(result)
        }

        // Fallback for other when() usage patterns
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
        const result = originalWhen.call(this, condition, options)
        return createSchema(result)
      }
    }

    return baseSchema as yup.NumberSchema
  }

  const schema = yup
    .number()
    .transform((_, oriVal) => {
      if (oriVal === '' || oriVal === null || oriVal === undefined) return null
      // no rounding: the value is a decimal fraction, so 0.0325 (3.25 %) must survive
      const x = typeof oriVal === 'string' ? Number(oriVal.replace(',', '.')) : (oriVal as number)
      return Number.isFinite(x) ? x : NaN
    })
    .nullable()
    .default(null)
    .test(
      'test-validPercent',
      () => t('custom.percent', { ns: 'validation' }),
      function (value) {
        if (value === null || value === undefined) return true
        // The percent representation (not the fraction) must have at most 2 decimals.
        const str = decimalToPercent(value).toString()
        const dot = str.indexOf('.')
        return dot === -1 || str.length - dot - 1 <= 2
      },
    )
    .typeError(() => t('mixed.default', { ns: 'validation' }))

  return createSchema(schema)
}

/* =================== A SERVER RECORD IN THE FORM =================== */

// A field backed by a server record holds the **record**, not its id. A summary
// card beside the field, a cross-field rule
// (`amount.max(yup.ref('merchant.creditLimit'))`) and the field's own label all
// read it straight out of form state, with no second lookup and no id→record
// resolution living inside the input.
//
// The schema therefore describes the **form** DTO, which is a different type from
// the **API** DTO. Nothing here converts between them: the submit callback maps
// the form's records to whatever the endpoint wants, in plain code you can read.
// That is deliberate — a mapping pass driven from schema metadata could collapse a
// record to an id but could never rename `merchant` to `merchantId`, so the call
// site ended up writing the mapping anyway, with hidden machinery underneath it.

declare const resourceBrand: unique symbol

/**
 * A server record held whole in form state.
 *
 * The tag is an optional phantom property, so a plain `T` assigns to a
 * `Resource<T>` and every member read works unchanged. It exists for exactly one
 * reason: `FormDraft` recurses into an object type and relaxes each of its
 * members to `| null`, which is right for a nested *form section* and wrong for a
 * fetched record — a `Merchant` would draft to `{ id: number | null, … }`, as if
 * the user were filling it in field by field. The tag marks it a leaf instead.
 */
export type Resource<T> = T & { readonly [resourceBrand]?: true }

/**
 * A field whose value is a fetched record — declare the form DTO with it:
 *
 * ```ts
 * const schema = yup.object({
 *   merchant: resource<Merchant>().required(),
 *   amount: double().required().max(yup.ref('merchant.creditLimit')),
 * })
 * ```
 *
 * The record survives validation (it is `mixed`, never transformed), so a rule can
 * reach into it by ref and a summary card can read it out of form state. Map it to
 * the API DTO in the submit callback: `{ merchantId: values.merchant.id }`.
 *
 * A rule reaching into the record must tolerate `null` — nothing picked yet. The
 * numeric bounds in this file skip an unresolved ref for that reason, and keeping
 * such a rule unconditional (no `.when()` gate) is what leaves it visible to
 * `describe()`, and so to a form's cross-field re-validation.
 */
export const resource = <T,>() => yup.mixed<Resource<T>>().nullable().default(null)

/* =================== FORM DRAFT TYPING =================== */

// Relax a schema's validated output (`InferType`, Submit) to its form-in-progress
// (Draft) shape: non-boolean leaves gain `| null` (their reset state), objects and
// arrays recurse (the container stays present), enums stay strict. See
// `frontend-mui/src/components/Form/SPEC.md`; `test/formDraft.test-d.ts` is the
// source of truth.

// Leaf types treated as opaque scalars. The class-instance members (DateOnly / Date
// / File / Blob) are the single maintenance point for a new value-object leaf.
export type FormDraftLeaf = string | number | bigint | DateOnly | Date | File | Blob

// Class-instance subset — caught before the object branch so they aren't recursed into.
type FormDraftClassLeaf = DateOnly | Date | File | Blob

// The `null | undefined` portion of `T`, re-added after drafting a container's members.
type FormDraftNullish<T> = Extract<T, null | undefined>

// Whether `T` is a *wide* primitive (relaxes to `| null`) vs a narrow literal union /
// enum (stays strict, like a boolean — a chosen select is never "unfilled").
type IsWidePrimitive<T> = [string] extends [T]
  ? true
  : [number] extends [T]
    ? true
    : [bigint] extends [T]
      ? true
      : false

// Array elements: a scalar/leaf slot keeps its type (a chips array is `string[]`, not
// `(string | null)[]`); only object elements (field-array rows) are drafted.
type FormDraftElement<U> = [NonNullable<U>] extends [FormDraftLeaf]
  ? U
  : [U] extends [boolean]
    ? U
    : IsResource<NonNullable<U>> extends true
      ? U
      : NonNullable<U> extends readonly unknown[]
        ? FormDraft<U>
        : NonNullable<U> extends object
          ? FormDraft<U>
          : U

// Whether `T` carries the `resource()` tag. `keyof` sees the optional phantom
// property, and no ordinary value type has this symbol among its keys. Checked
// after the `boolean` branch, which is also what absorbs `any` (`keyof any`
// contains every symbol, so an unguarded check would claim it).
type IsResource<T> = typeof resourceBrand extends keyof T ? true : false

// Tuple-wrapped checks (`[T] extends [X]`) suppress union distribution so e.g.
// `DateOnly | null` is classified whole; `NonNullable<T>` lets a nullable leaf still
// match. Idempotent: `FormDraft<FormDraft<X>> = FormDraft<X>`.
export type FormDraft<T> = [T] extends [boolean]
  ? T
  : IsResource<NonNullable<T>> extends true
    ? NonNullable<T> | null
    : [NonNullable<T>] extends [FormDraftClassLeaf]
      ? NonNullable<T> | null
      : IsWidePrimitive<NonNullable<T>> extends true
        ? NonNullable<T> | null
        : NonNullable<T> extends readonly (infer U)[]
          ? FormDraftElement<U>[] | FormDraftNullish<T>
          : NonNullable<T> extends object
            ? { [K in keyof NonNullable<T>]: FormDraft<NonNullable<T>[K]> } | FormDraftNullish<T>
            : T

// `InferSubmit<S>` = the validated output; `InferDraft<S>` = its form-in-progress
// twin. Both describe the **form** DTO — a schema holding a `resource()` validates
// to the record, not to an id. The API DTO is a separate type the submit callback
// maps to, so it is never inferred from the schema.
export type InferSubmit<S extends yup.ISchema<unknown>> = yup.InferType<S>
export type InferDraft<S extends yup.ISchema<unknown>> = FormDraft<yup.InferType<S>>

// yup's own `InferType` is deliberately NOT re-exported: it names only one of a
// schema's two types, and reads as if it were *the* type — so a Draft-side value
// gets annotated with it, the annotation disagrees with reality, and the tempting
// fix is to weaken the schema (drop a `.required()`), silently deleting a
// validation rule. An explicit export shadows the `export * from 'yup'` above, so
// this unsatisfiable constraint is what a caller hits — the error text names the
// two replacements. Use `InferSubmit<S>` or `InferDraft<S>`.
export type InferType<S extends { 'use instead': 'InferSubmit<S> (validated output) | InferDraft<S> (form-in-progress)' }> =
  S

/* =================== CUSTOM YUP TYPE DECLARATION =================== */

declare module 'yup' {
  interface StringSchema<
    TType extends yup.Maybe<string> = string | undefined,
    TContext = yup.AnyObject,
    TDefault = undefined,
    TFlags extends yup.Flags = '',
  > extends yup.Schema<TType, TContext, TDefault, TFlags> {
    emptyToNull(): StringSchema<TType, TContext>
    /**
     * @deprecated Use `yup.dateOnly()` for new development schema function instead. This method returns strings, while the new schema returns DateOnly objects.
     */
    validDate(message?: yup.Message): StringSchema<TType, TContext>
    /**
     * @deprecated Use `yup.dateOnly()` for new development schema function instead. This method returns strings, while the new schema returns DateOnly objects.
     */
    dateOnly(message?: yup.Message): StringSchema<TType, TContext>
    validCanadianPhone(message?: yup.Message): StringSchema<TType, TContext>
    validPhoneExtension(message?: yup.Message): StringSchema<TType, TContext>
    validCanadianPostalCode(message?: yup.Message): StringSchema<TType, TContext>
    validSIN(message?: yup.Message): StringSchema<TType, TContext>
    validCharacters(message?: yup.Message): StringSchema<TType, TContext>
    validAgeRequirement(
      ref: yup.Reference<EProvince | null | undefined>,
      message?: yup.Message,
    ): StringSchema<TType, TContext>
    validProvinceRequirement(
      birthDateRef: yup.Reference<string | null | undefined> | string | undefined | null,
      message?: yup.Message,
    ): StringSchema<TType, TContext>
  }

  interface DateOnlySchema<
    TType extends yup.Maybe<DateOnly> = DateOnly | undefined,
    TContext = yup.AnyObject,
    TDefault = undefined,
    TFlags extends yup.Flags = '',
  > extends yup.MixedSchema<TType, TContext, TDefault, TFlags> {
    min(
      minDate: DateOnly | Date | yup.Reference<DateOnly | Date>,
      messageOrOptions?: yup.Message | DateBoundOptions,
    ): DateOnlySchema<TType, TContext, TDefault, TFlags>
    max(
      maxDate: DateOnly | Date | yup.Reference<DateOnly | Date>,
      messageOrOptions?: yup.Message | DateBoundOptions,
    ): DateOnlySchema<TType, TContext, TDefault, TFlags>
    default<D extends yup.Maybe<TType>>(
      def: yup.DefaultThunk<D, TContext>,
    ): yup.DateOnlySchema<TType, TContext, D, yup.ToggleDefault<TFlags, D>>
    defined(msg?: yup.Message): yup.DateOnlySchema<yup.Defined<TType>, TContext, TDefault, TFlags>
    optional(): yup.DateOnlySchema<TType | undefined, TContext, TDefault, TFlags>
    required(msg?: yup.Message): yup.DateOnlySchema<NonNullable<TType>, TContext, TDefault, TFlags>
    notRequired(): yup.DateOnlySchema<yup.Maybe<TType>, TContext, TDefault, TFlags>
    nullable(msg?: yup.Message): yup.DateOnlySchema<TType | null, TContext, TDefault, TFlags>
    nonNullable(msg?: yup.Message): yup.DateOnlySchema<Exclude<TType, null>, TContext, TDefault, TFlags>
    validAgeRequirement(
      ref: yup.Reference<EProvince | null | undefined>,
      message?: yup.Message,
    ): DateOnlySchema<TType, TContext, TDefault, TFlags>
  }
  interface ArraySchema<
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    TIn extends any[] | null | undefined,
    TContext,
    TDefault = undefined,
    TFlags extends yup.Flags = '',
  > extends yup.Schema<TIn, TContext, TDefault, TFlags> {
    unique(m?: UniqueMapper, message?: yup.Message): ArraySchema<TIn, TContext>
  }

  interface NumberSchema<
    TType extends yup.Maybe<number> = number | undefined,
    TContext = yup.AnyObject,
    TDefault = undefined,
    TFlags extends yup.Flags = '',
  > extends yup.Schema<TType, TContext, TDefault, TFlags> {
    validPercent(): NumberSchema<TType, TContext>
  }
}

/* =================== CUSTOM ERROR MESSAGES =================== */

yup.setLocale({
  mixed: {
    default: () => t('mixed.default', { ns: 'validation' }),
    required: () => t('mixed.required', { ns: 'validation' }),
    defined: () => t('mixed.defined', { ns: 'validation' }),
    notNull: () => t('mixed.notNull', { ns: 'validation' }),
    oneOf: () => t('mixed.oneOf', { ns: 'validation' }),
    notOneOf: () => t('mixed.notOneOf', { ns: 'validation' }),
  },
  string: {
    length: ({ length }) => t('string.length', { count: length, ns: 'validation' }),
    email: () => t('string.email', { ns: 'validation' }),
    min: ({ min }) => t('string.min', { count: min, ns: 'validation' }),
    max: ({ max }) => t('string.max', { count: max, ns: 'validation' }),
    matches: () => t('string.matches', { ns: 'validation' }),
    url: () => t('string.url', { ns: 'validation' }),
    uuid: () => t('string.uuid', { ns: 'validation' }),
    trim: () => t('string.trim', { ns: 'validation' }),
    lowercase: () => t('string.lowercase', { ns: 'validation' }),
    uppercase: () => t('string.uppercase', { ns: 'validation' }),
  },
  number: {
    min: ({ min }) => t('number.min', { min, ns: 'validation' }),
    max: ({ max }) => t('number.max', { max, ns: 'validation' }),
    lessThan: ({ less }) => t('number.lessThan', { less, ns: 'validation' }),
    moreThan: ({ more }) => t('number.moreThan', { more, ns: 'validation' }),
    positive: () => t('number.positive', { ns: 'validation' }),
    negative: () => t('number.negative', { ns: 'validation' }),
    integer: () => t('number.integer', { ns: 'validation' }),
  },
  date: {
    min: ({ min }) => t('date.min', { min, ns: 'validation' }),
    max: ({ max }) => t('date.max', { max, ns: 'validation' }),
  },
  array: {
    min: ({ min }) => t('array.min', { count: min, ns: 'validation' }),
    max: ({ max }) => t('array.max', { count: max, ns: 'validation' }),
    length: ({ length }) => t('array.length', { count: length, ns: 'validation' }),
  },
  object: {
    noUnknown: () => t('object.noUnknown', { ns: 'validation' }),
  },
  boolean: {
    isValue: ({ value }) =>
      value ? t('boolean.isTrue', { ns: 'validation' }) : t('boolean.isFalse', { ns: 'validation' }),
  },
})
