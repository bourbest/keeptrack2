import { Box } from '@mui/material'
import { CircleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import Icon from '../components/Icon'
import { SubsectionTitle, Subtitle } from '../typography'
import type { ContextualPresentation, ErrorDescriptor } from './types'

export interface ErrorPageProps {
  descriptor: ErrorDescriptor
  presentation: ContextualPresentation
}

// The default `page`-host surface for a `contextual` error. Replace app-wide via
// `ErrorProvider`'s `surfaces.page`.
const DefaultErrorPage = ({ descriptor, presentation }: ErrorPageProps) => {
  const { t } = useTranslation()
  const message = presentation.message ?? (descriptor.messages.join('\n') || undefined)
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
      <Box sx={{ display: 'inline-flex' }}>
        <Icon icon={CircleAlert} size="xl" color="error" />
      </Box>
      <SubsectionTitle>{presentation.title ?? t('error', { ns: 'global' })}</SubsectionTitle>
      {message && <Subtitle>{message}</Subtitle>}
    </Box>
  )
}

export default DefaultErrorPage
