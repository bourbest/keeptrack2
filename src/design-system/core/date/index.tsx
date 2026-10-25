import { Locale, setDefaultOptions } from 'date-fns'
import { enCA, frCA } from 'date-fns/locale'
import { createContext, useContext, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

interface Props {
  children: ReactNode
}

// le format de date CA n'est pas défini correctement dans date-fns
const dateFormats = {
  full: 'EEEE d MMMM yyyy',
  long: 'd MMMM yyyy',
  medium: 'd MMM yyyy',
  short: 'yyyy-MM-dd',
}

// Original source function. Import do not work
const buildFormatLongFn = (args: { formats: Record<string, string>; defaultWidth: string }) => {
  return (options: { width?: string } = {}) => {
    const width = options.width ? String(options.width) : args.defaultWidth
    const format = args.formats[width] || args.formats[args.defaultWidth]
    return format
  }
}

frCA.formatLong.date = buildFormatLongFn({
  formats: dateFormats,
  defaultWidth: 'full',
})

export * from 'date-fns'
export * from './dateOnly'

const DateFnsContext = createContext<{ locale: Locale }>({ locale: enCA })

export const useDateFnsLocale = () => {
  const context = useContext(DateFnsContext)
  if (!context) {
    throw new Error('useDateFnsLocale must be used within a DateFnsLocaleProvider')
  }
  return context
}

export const DateFnsLocaleProvider = ({ children }: Props) => {
  const {
    i18n: { resolvedLanguage },
  } = useTranslation()

  const locale = resolvedLanguage === 'fr' ? frCA : enCA
  setDefaultOptions({ locale })

  return <DateFnsContext.Provider value={{ locale }}>{children}</DateFnsContext.Provider>
}
