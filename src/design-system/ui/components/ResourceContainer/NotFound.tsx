import { Box } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { DisplayValue, SubsectionTitle, Subtitle } from '../../typography'

// The default not-found surface shown when a required URL param is missing /
// invalid or a primary resource 404s. Override per page via the container's
// `notFound` prop. Copy lives in `@ds/core`'s `global` namespace.
const NotFound = () => {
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
      <DisplayValue sx={{ color: 'text.secondary' }}>404</DisplayValue>
      <SubsectionTitle>{t('resourceContainer.notFoundTitle', { ns: 'global' })}</SubsectionTitle>
      <Subtitle>{t('resourceContainer.notFoundMessage', { ns: 'global' })}</Subtitle>
    </Box>
  )
}

export default NotFound
