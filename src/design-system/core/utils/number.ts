import i18n from '../i18n'

export const formatSignedNumber = (data?: number | string | null): string => {
  if (data === undefined || data === null) return ''
  const amount = typeof data === 'string' ? parseFloat(data) : data
  if (Number.isNaN(amount)) return ''
  const positiveAmount = Math.abs(amount)
  const val = positiveAmount
    .toLocaleString(`${i18n.language}-CA`, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
    .replace(' ', '\u202F')
  return amount < 0 ? `-${val}` : `+${val}`
}

export const formatNumber = (data?: number | string | null): string => {
  if (data === undefined || data === null) return ''
  const amount = typeof data === 'string' ? parseFloat(data) : data
  if (Number.isNaN(amount)) return ''
  return amount
    .toLocaleString(`${i18n.language}-CA`, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })
    .replace(' ', '\u202F')
}

type ConditionalNumberParam = number | string | null | undefined

type ConditionalNumberResult<T> = T extends null | undefined ? number | null : number

export const normalizeNumber = <T extends ConditionalNumberParam>(data: T): ConditionalNumberResult<T> => {
  if (data === undefined || data === null) return null as ConditionalNumberResult<T>
  if (typeof data === 'number') return Math.round(data * 100) / 100

  const number = Number(data.replace(',', '.').replace(' ', '').replace('$', ''))
  if (Number.isNaN(number)) return null as ConditionalNumberResult<T>

  return Math.round(number * 100) / 100
}

export const formatPercentage = (data?: number | string | null): string => {
  let amount = 0

  if (data === null || data === undefined) {
    return '0.00'
  }

  if (typeof data === 'number') {
    amount = data
  } else if (typeof data === 'string') {
    amount = parseFloat(data)
  }

  return `${amount.toFixed(2)}`
}

// Percent <-> decimal-fraction conversions, rounded to avoid float artifacts
// (e.g. 100 * 0.058 = 5.800000000000001). Shared by `<ControlledPercentField>`,
// `<ControlledPercentSlider>` and `yup.percent()` (see docs/validation.md) so a typed
// value, a dragged value and a validation message always agree on the conversion.
export const decimalToPercent = (decimal: number): number => Math.round(decimal * 1e8) / 1e6
export const percentToDecimal = (percent: number): number => Math.round(percent * 1e6) / 1e8
