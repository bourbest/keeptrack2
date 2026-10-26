import { Link, Skeleton, Stack, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { useGetNotificationCounts } from '@src/api/notification-api'
import { useClientChoiceLabel } from '@src/components/Client/useClientChoiceLabel'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import EmptyState from '@src/components/Table/EmptyState'
import TableCard from '@src/components/Table/TableCard'
import { FROM_SM } from '@src/components/Table/table-cell-display'
import { clientPaths } from '@src/containers/Clients/client-paths'
import { useFromHere } from '@src/hooks/useBackPath'
import { NOTIFICATION_CATEGORIES } from '@src/types/notification'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { CATEGORY_PATHS, useFollowedClients } from './FollowedClients-hooks'

/** The files the user follows, with a line per kind of unread change, each leading to its tab. */
const FollowedClients = () => {
  const { t } = useTranslation()
  const headingId = useId()
  const fromHere = useFromHere()
  const choiceLabel = useClientChoiceLabel()
  const { clients, query } = useFollowedClients()
  const { data: counts } = useGetNotificationCounts()

  return (
    <Stack spacing={2} component="section" aria-labelledby={headingId}>
      <Typography variant="h2" id={headingId}>
        {t('dashboard.followedClients')}
      </Typography>
      {query.error && <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />}
      {query.isPending && <Skeleton variant="rounded" height={160} />}
      {clients?.length === 0 && <EmptyState>{t('dashboard.noFollowedClient')}</EmptyState>}
      {!!clients?.length && (
        <TableCard>
          <TableHead>
            <TableRow>
              <TableCell>{t('dashboard.lastName')}</TableCell>
              <TableCell>{t('dashboard.firstName')}</TableCell>
              <TableCell sx={FROM_SM}>{t('dashboard.clientType')}</TableCell>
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
                  <TableCell sx={FROM_SM}>{choiceLabel('clientTypeId', client.values.clientTypeId)}</TableCell>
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
        </TableCard>
      )}
    </Stack>
  )
}

export default FollowedClients
