import { Box } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { DisplayValue, SubsectionTitle, Subtitle } from '../typography'

// The default 403 surface — the page exists but the user lacks the rights. Mirrors
// ResourceContainer's NotFound exactly (layout, typography, copy location). Copy
// lives in `@if/core`'s `global` namespace. Exported so apps can render it manually.
const Forbidden = () => {
  const { t } = useTranslation()
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1,
        py: 8,
        textAlign: 'center',
      }}
    >
      <DisplayValue sx={{ color: 'text.secondary' }}>403</DisplayValue>
      <SubsectionTitle>{t('access.forbiddenTitle', { ns: 'global' })}</SubsectionTitle>
      <Subtitle>{t('access.forbiddenMessage', { ns: 'global' })}</Subtitle>
    </Box>
  )
}

export default Forbidden
