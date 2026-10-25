import { PageContainer } from '@ds/ui'
import ExampleList from './components/ExampleList/ExampleList'
import { useTranslation } from 'react-i18next'

const ExampleListPage = () => {
  const { t } = useTranslation()

  return (
    <PageContainer title={t('example.title')}>
      <ExampleList />
    </PageContainer>
  )
}

export default ExampleListPage
