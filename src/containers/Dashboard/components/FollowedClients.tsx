import {
  Link,
  Paper,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { useGetNotificationCounts } from '@src/api/notification-api'
import { useClientChoiceLabel } from '@src/components/Client/useClientChoiceLabel'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import { clientPaths } from '@src/containers/Clients/client-paths'
import { useFromHere } from '@src/hooks/useBackPath'
import { NOTIFICATION_CATEGORIES } from '@src/types/notification'
import { useTranslation } from 'react-i18next'
import { CATEGORY_PATHS, useFollowedClients } from './FollowedClients-hooks'

const hiddenOnXs = { display: { xs: 'none', sm: 'table-cell' } }

/** The files the user follows, with a line per kind of unread change, each leading to its tab. */
const FollowedClients = () => {
  const { t } = useTranslation()
  const fromHere = useFromHere()
  const choiceLabel = useClientChoiceLabel()
  const { clients, query } = useFollowedClients()
  const { data: counts } = useGetNotificationCounts()

  return (
    <Stack spacing={2} component="section">
      <Typography variant="h2">{t('dashboard.followedClients')}</Typography>
      {query.error && <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />}
      {query.isPending && <Skeleton variant="rounded" height={160} />}
      {clients?.length === 0 && <Typography color="text.secondary">{t('dashboard.noFollowedClient')}</Typography>}
      {!!clients?.length && (
        <Paper variant="outlined">
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>{t('dashboard.lastName')}</TableCell>
                  <TableCell>{t('dashboard.firstName')}</TableCell>
                  <TableCell sx={hiddenOnXs}>{t('dashboard.clientType')}</TableCell>
                  <TableCell>{t('dashboard.notifications')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {clients.map((client) => {
                  const categories = counts?.byClient.get(client.id)
                  return (
                    <TableRow key={client.id} hover>
                      <TableCell>
                        <Link href={clientPaths.detail(client.id)} state={fromHere}>
                          {client.values.lastName}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link href={clientPaths.detail(client.id)} state={fromHere}>
                          {client.values.firstName}
                        </Link>
                      </TableCell>
                      <TableCell sx={hiddenOnXs}>{choiceLabel('clientTypeId', client.values.clientTypeId)}</TableCell>
                      <TableCell>
                        {categories && (
                          <Stack>
                            {NOTIFICATION_CATEGORIES.filter((category) => categories[category] > 0).map((category) => (
                              <Link
                                key={category}
                                variant="body2"
                                href={CATEGORY_PATHS[category](client.id)}
                                state={fromHere}
                              >
                                {t(`dashboard.categories.${category}`, { count: categories[category] })}
                              </Link>
                            ))}
                          </Stack>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}
    </Stack>
  )
}

export default FollowedClients
