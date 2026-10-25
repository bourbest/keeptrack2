import { Skeleton } from '@mui/material'
import { useGetFormShortcut } from '@src/api/form-shortcut-api'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import PageContainer from '@src/components/Layout/PageContainer'
import { useRouteParam } from '@src/hooks/useRouteParam'
import { useTranslation } from 'react-i18next'
import FormShortcutForm from './components/FormShortcutForm'

/** A 404 replaces the page (`useGetFormShortcut`). */
const EditFormShortcutPage = () => {
  const { t } = useTranslation()
  const formShortcutId = useRouteParam('formShortcutId')
  const { data: shortcut, isPending, error, refetch } = useGetFormShortcut(formShortcutId)

  return (
    <PageContainer title={t('formShortcuts.editTitle')}>
      {error && <ErrorAlert error={error} withTitle onRetry={() => void refetch()} />}
      {isPending && <Skeleton variant="rounded" height={240} />}
      {shortcut && <FormShortcutForm shortcut={shortcut} />}
    </PageContainer>
  )
}

export default EditFormShortcutPage
