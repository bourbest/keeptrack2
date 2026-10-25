import { Address } from '../types'

// Display formatter (514-xxx-xxxx). NOT a `tel:` normaliser — it keeps parens
// and spaces. Use `telHref` to build a dialable link.
export const formatPhone = (phoneNumber: string | undefined | null): string => {
  if (!phoneNumber) return 'N/A'
  const phoneNumberClean = phoneNumber.replace(/-/g, '')
  return `${phoneNumberClean.slice(0, 3)}-${phoneNumberClean.slice(3, 6)}-${phoneNumberClean.slice(6)}`
}

// Strips the separators we use for display (dashes, spaces, parens), leaving
// digits and any leading `+`. The idiom we used to re-inline everywhere.
export const normalizePhone = (phone: string): string => phone.replaceAll(/[- ()]/g, '')

// `tel:` href from a phone in any display shape. Returns undefined for nullish
// or separators-only input, so a missing phone yields no href, not a dead link.
export const telHref = (phone: string | null | undefined): string | undefined => {
  const digits = phone ? normalizePhone(phone) : ''
  return digits ? `tel:${digits}` : undefined
}

// `mailto:` href from an email. Undefined when blank after trim.
export const mailtoHref = (email: string | null | undefined): string | undefined => {
  const trimmed = email?.trim()
  return trimmed ? `mailto:${trimmed}` : undefined
}

export const copyMessage = (text: string) => navigator.clipboard.writeText(text)

export const formatAddress = (address?: Address | null) => {
  if (!address) return 'N/A'
  let ret = ''
  const unit = address.apartment || address.suite
  if (unit) ret = ret.concat(`${unit}-`)
  if (address.civicNumber) ret = ret.concat(address.civicNumber)
  if (address.street) ret = ret.concat(` ${address.street}`)
  if (address.city) ret = ret.concat(`, ${address.city}`)
  if (address.stateIso) ret = ret.concat(`, ${address.stateIso}`)
  if (address.country) ret = ret.concat(`, ${address.country}`)
  if (address.postalCode) ret = ret.concat(`, ${address.postalCode.toUpperCase()}`)
  return ret
}

export const removeDiacritics = (text: string): string => {
  if (!text.trim()) {
    return text
  }

  const normalizedText = text.normalize('NFD')
  const removedDiacritics = normalizedText.replace(/[\u0300-\u036f]/g, '')
  return removedDiacritics.normalize('NFC')
}
