import { IconButton } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { BodyText } from '../typography'

/**
 * Two-state FR/EN toggle, sibling of ThemeModePicker. Shows the *other*
 * language as the switch target; LanguageDetector persists the choice.
 */
const LanguagePicker = () => {
  const { i18n } = useTranslation()
  const next = i18n.resolvedLanguage === 'fr' ? 'en' : 'fr'
  return (
    <IconButton color="inherit" size="small" onClick={() => i18n.changeLanguage(next)}>
      <BodyText>{next.toUpperCase()}</BodyText>
    </IconButton>
  )
}

export default LanguagePicker
