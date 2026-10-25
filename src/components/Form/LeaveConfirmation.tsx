import { useLeaveConfirmation } from './useLeaveConfirmation'

/**
 * Renders nothing; asks before leaving the page while `shouldConfirm()` is true. A component rather than a hook call in
 * `FormContainer`: `useBlocker` needs the router, and dialogs render outside it.
 */
const LeaveConfirmation = ({ shouldConfirm }: { shouldConfirm: () => boolean }) => {
  useLeaveConfirmation(shouldConfirm)
  return null
}

export default LeaveConfirmation
