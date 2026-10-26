import {
  Button,
  Card,
  CardContent,
  Chip,
  Link,
  List,
  ListItem,
  ListItemText,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material'
import TooltipIconButton from '@src/components/Layout/TooltipIconButton'
import { useGetClientLinks } from '@src/api/client-link-api'
import { useClearOrphanNotifications, useGetNotificationCounts, useMarkTargetAsRead } from '@src/api/notification-api'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import { useFromHere } from '@src/hooks/useBackPath'
import { Plus, Unlink } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { clientPaths } from '../client-paths'
import { useClientChoiceLabel } from '@src/components/Client/useClientChoiceLabel'
import { useAddClientLink, useRemoveClientLink } from './ClientLinksCard-hooks'
import NotificationChip from './NotificationChip'

interface ClientLinksCardProps {
  clientId: string
  /** Names as text, without adding nor removing (print). */
  readOnly?: boolean
}

/** The files linked to this one: open them, link another, remove a link. A deleted other end is left out. */
const ClientLinksCard = ({ clientId, readOnly = false }: ClientLinksCardProps) => {
  const { t } = useTranslation()
  const fromHere = useFromHere()
  const choiceLabel = useClientChoiceLabel()
  const linksQuery = useGetClientLinks(clientId)
  const { data: links, isPending, error, refetch } = linksQuery
  useClearOrphanNotifications(clientId, ['link'], linksQuery, (link) => !!link.otherClient)
  const { data: counts } = useGetNotificationCounts()
  const markAsRead = useMarkTargetAsRead()
  const addLink = useAddClientLink(clientId, links ?? [])
  const removeLink = useRemoveClientLink()
  const shown = links?.filter((link) => link.otherClient) ?? []

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
          <Typography variant="h3">{t('clients.view.links')}</Typography>
          {links && !readOnly && (
            <Button size="small" startIcon={<Plus size={16} />} onClick={() => void addLink()}>
              {t('clients.links.add')}
            </Button>
          )}
        </Stack>
        {error && <ErrorAlert error={error} onRetry={() => void refetch()} />}
        {isPending && <Skeleton variant="rounded" height={80} />}
        {links && shown.length === 0 && (
          <Typography variant="body2" color="text.secondary">
            {t('clients.view.noLinks')}
          </Typography>
        )}
        {shown.length > 0 && (
          <List dense disablePadding>
            {shown.map((link) => {
              const other = link.otherClient!
              const name = `${other.values.firstName} ${other.values.lastName}`
              return (
                <ListItem
                  key={link.id}
                  disableGutters
                  secondaryAction={
                    !readOnly && (
                      <TooltipIconButton
                        title={t('clients.links.remove')}
                        edge="end"
                        size="small"
                        aria-label={t('clients.links.removeNamed', { name })}
                        onClick={() => void removeLink(link, name)}
                      >
                        <Unlink size={16} />
                      </TooltipIconButton>
                    )
                  }
                >
                  <ListItemText
                    primary={
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        {readOnly ? (
                          name
                        ) : (
                          <>
                            <Link
                              href={clientPaths.detail(other.id)}
                              state={fromHere}
                              onClick={() => markAsRead(link.id)}
                            >
                              {name}
                            </Link>
                            <NotificationChip targetId={link.id} notifications={counts?.byTarget.get(link.id)} />
                          </>
                        )}
                        {other.isArchived && <Chip size="small" color="warning" label={t('clients.view.archived')} />}
                      </Stack>
                    }
                    secondary={choiceLabel('clientTypeId', other.values.clientTypeId)}
                  />
                </ListItem>
              )
            })}
          </List>
        )}
      </CardContent>
    </Card>
  )
}

export default ClientLinksCard
