import { Chip, Tooltip } from '@mui/material'
import { useMarkTargetAsRead } from '@src/api/notification-api'
import type { TargetNotifications } from '@src/types/notification'
import { useTranslation } from 'react-i18next'

interface NotificationChipProps {
  targetId: string
  /** Its unread notifications; nothing shown without. */
  notifications: TargetNotifications | undefined
}

/** "New" / "Modified" on a note, document, file or link with unread notifications; a click marks them as read. */
const NotificationChip = ({ targetId, notifications }: NotificationChipProps) => {
  const { t } = useTranslation()
  const markAsRead = useMarkTargetAsRead()

  if (!notifications) return null
  return (
    // `describeChild`: the action describes the chip, its visible label stays its accessible name.
    <Tooltip title={t('notifications.markAsRead')} describeChild>
      <Chip
        size="small"
        color="secondary"
        label={t(`notifications.${notifications.status}.${notifications.subject}`)}
        onClick={() => markAsRead(targetId)}
      />
    </Tooltip>
  )
}

export default NotificationChip
