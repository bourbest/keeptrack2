import { Box, Button, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { describeError } from './describeError'

interface ErrorPageProps {
  /** Omitted: a plain "page not found". */
  error?: unknown
}

/**
 * Full-page error: the error boundary's fallback and the unknown-route page. Its `href` goes through the router when
 * there is one and is a plain link otherwise (see `LinkComponent`), so it also works above the router.
 */
const ErrorPage = ({ error }: ErrorPageProps) => {
  const { t } = useTranslation()
  const { title, message } =
    error === undefined ? { title: t('errors.notFoundTitle'), message: t('errors.notFound') } : describeError(error, t)

  return (
    <Box sx={{ minHeight: '60vh', display: 'grid', placeItems: 'center', p: 3 }}>
      <Stack spacing={2} sx={{ maxWidth: 480, textAlign: 'center', alignItems: 'center' }}>
        <Typography variant="h1">{title}</Typography>
        <Typography color="text.secondary">{message}</Typography>
        <Stack direction="row" spacing={1}>
          <Button variant="contained" href="/">
            {t('common.home')}
          </Button>
          {error !== undefined && (
            <Button variant="outlined" onClick={() => window.location.reload()}>
              {t('common.reload')}
            </Button>
          )}
        </Stack>
      </Stack>
    </Box>
  )
}

export default ErrorPage
