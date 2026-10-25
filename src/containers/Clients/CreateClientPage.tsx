import PageContainer from '@src/components/Layout/PageContainer'
import { useBackPath } from '@src/hooks/useBackPath'
import { useTranslation } from 'react-i18next'
import { clientPaths } from './client-paths'
import ClientForm from './components/ClientForm'

const CreateClientPage = () => {
  const { t } = useTranslation()
  const { backPath, fromState } = useBackPath(clientPaths.list())

  return (
    <PageContainer title={t('clients.edit.createTitle')}>
      <ClientForm cancelPath={backPath} fromState={fromState} />
    </PageContainer>
  )
}

export default CreateClientPage
