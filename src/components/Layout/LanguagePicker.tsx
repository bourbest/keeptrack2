import { Button } from '@mui/material'
import { SUPPORTED_LANGUAGES } from '@src/i18n'
import { useTranslation } from 'react-i18next'

/** Toggles between the two languages; the label shows the one you switch to. */
const LanguagePicker = () => {
  const { t, i18n } = useTranslation()
  const next = SUPPORTED_LANGUAGES.find((language) => language !== i18n.resolvedLanguage) ?? 'fr'

  return (
    <Button
      color="inherit"
      size="small"
      aria-label={t('common.language')}
      onClick={() => void i18n.changeLanguage(next)}
      sx={{ minWidth: 0, fontWeight: 600 }}
    >
      {next.toUpperCase()}
    </Button>
  )
}

export default LanguagePicker
