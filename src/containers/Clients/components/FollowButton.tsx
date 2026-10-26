import { Box, Button, Tooltip } from '@mui/material'
import { useGetClientSubscription, useSubscribeToClient, useUnsubscribeFromClient } from '@src/api/subscription-api'
import { useAuth } from '@src/contexts/auth-context'
import { Eye } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/** Follows the client file (its changes by others reach the dashboard and the badges), or stops following it. */
const FollowButton = ({ clientId }: { clientId: string }) => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { data: subscription, isPending } = useGetClientSubscription(clientId)
  const { mutate: subscribe, isPending: isSubscribing } = useSubscribeToClient()
  const { mutate: unsubscribe, isPending: isUnsubscribing } = useUnsubscribeFromClient()

  if (!user) return null
  const disabled = isPending || isSubscribing || isUnsubscribing

  return (
    <Tooltip title={subscription ? t('subscriptions.unfollow') : ''}>
      {/* A disabled button gets no pointer events: the box carries the tooltip. */}
      <Box component="span">
        <Button
          variant={subscription ? 'contained' : 'outlined'}
          color="secondary"
          startIcon={<Eye size={18} />}
          disabled={disabled}
          aria-pressed={!!subscription}
          onClick={() => (subscription ? unsubscribe(subscription) : subscribe({ clientId, userId: user.id }))}
        >
          {subscription ? t('subscriptions.following') : t('subscriptions.follow')}
        </Button>
      </Box>
    </Tooltip>
  )
}

export default FollowButton
