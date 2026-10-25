import { Box, Button, Stack, Typography } from '@mui/material'
import { dashboardPaths } from '@src/containers/Dashboard/dashboard-paths'
import { useTranslation } from 'react-i18next'
import { describeError } from '@src/errors/describe-error'

interface ErrorPageProps {
  /** Omitted: a plain "page not found". */
  error?: unknown
}

/**
 * Full-page error, rendered in place of the page (URL kept): unknown route, missing permission, a page query's 403 /
 * 404, and the error boundaries' fallback. Its `href` goes through the router when there is one and is a plain link
 * otherwise (see `LinkComponent`), so it also works above the router.
 */
const ErrorPage = ({ error }: ErrorPageProps) => {
  const { t } = useTranslation()
  const { title, message, status } =
    error === undefined
      ? { title: t('errors.notFoundTitle'), message: t('errors.notFound'), status: 404 }
      : describeError(error, t)
  // Reloading does not fix a refusal or a missing resource.
  const canReload = status === undefined || status >= 500

  return (
    <Box sx={{ minHeight: '60vh', display: 'grid', placeItems: 'center', p: 3 }}>
      <Stack spacing={2} sx={{ maxWidth: 480, textAlign: 'center', alignItems: 'center' }}>
        <Typography variant="h1">{title}</Typography>
        <Typography color="text.secondary">{message}</Typography>
        <Stack direction="row" spacing={1}>
          <Button variant="contained" href={dashboardPaths.home()}>
            {t('common.home')}
          </Button>
          {canReload && (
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
