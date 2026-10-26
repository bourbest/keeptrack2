import { Chip, Stack, Tab, Tabs } from '@mui/material'
import { useGetNotificationCounts } from '@src/api/notification-api'
import { useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import { clientPaths } from '../client-paths'

const TABS = [
  { tab: 'notes', subject: 'note' },
  { tab: 'documents', subject: 'document' },
  { tab: 'files', subject: 'file' },
] as const

/**
 * The file's content tabs, one route each, with the count of unread notifications (distinct notes, documents, files).
 * A tab link keeps the file's location state: its "back" stays.
 */
const ClientTabs = ({ clientId }: { clientId: string }) => {
  const { t } = useTranslation()
  const location = useLocation()
  const { data: counts } = useGetNotificationCounts()
  const subjectCounts = counts?.byClientSubject.get(clientId)
  const state: unknown = location.state
  const current = TABS.find(({ tab }) => location.pathname === clientPaths[tab](clientId))?.tab ?? false

  return (
    <Tabs value={current} variant="scrollable" sx={{ borderBottom: 1, borderColor: 'divider', mt: 4, mb: 3 }}>
      {TABS.map(({ tab, subject }) => {
        const count = subjectCounts?.[subject] ?? 0
        return (
          <Tab
            key={tab}
            value={tab}
            href={clientPaths[tab](clientId)}
            state={state}
            label={
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <span>{t(`clients.tabs.${tab}`)}</span>
                {count > 0 && (
                  <Chip
                    size="small"
                    color="secondary"
                    label={count}
                    aria-label={t('notifications.unread', { count })}
                  />
                )}
              </Stack>
            }
          />
        )
      })}
    </Tabs>
  )
}

export default ClientTabs
