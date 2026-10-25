import { Card, CardContent, Link, List, ListItem, ListItemText, Skeleton, Typography } from '@mui/material'
import { useGetClientLinks } from '@src/api/client-link-api'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import { useFromHere } from '@src/hooks/useBackPath'
import { useTranslation } from 'react-i18next'
import { clientPaths } from '../client-paths'
import { useClientChoiceLabel } from '../useClientChoiceLabel'

/** The files linked to this one, read-only (managed with the file's tabs, step 5). A deleted other end is left out. */
const ClientLinksCard = ({ clientId }: { clientId: string }) => {
  const { t } = useTranslation()
  const fromHere = useFromHere()
  const choiceLabel = useClientChoiceLabel()
  const { data: links, isPending, error, refetch } = useGetClientLinks(clientId)
  const others = links?.flatMap((link) => (link.otherClient ? [link.otherClient] : [])) ?? []

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Typography variant="h3" sx={{ mb: 1 }}>
          {t('clients.view.links')}
        </Typography>
        {error && <ErrorAlert error={error} onRetry={() => void refetch()} />}
        {isPending && <Skeleton variant="rounded" height={80} />}
        {links && others.length === 0 && (
          <Typography variant="body2" color="text.secondary">
            {t('clients.view.noLinks')}
          </Typography>
        )}
        {others.length > 0 && (
          <List dense disablePadding>
            {others.map((other) => (
              <ListItem key={other.id} disableGutters>
                <ListItemText
                  primary={
                    <Link href={clientPaths.detail(other.id)} state={fromHere}>
                      {other.values.firstName} {other.values.lastName}
                    </Link>
                  }
                  secondary={choiceLabel('clientTypeId', other.values.clientTypeId)}
                />
              </ListItem>
            ))}
          </List>
        )}
      </CardContent>
    </Card>
  )
}

export default ClientLinksCard
