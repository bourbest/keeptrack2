import PageContainer from '@src/components/Layout/PageContainer'
import { useTranslation } from 'react-i18next'

const HomePage = () => {
  const { t } = useTranslation()

  return <PageContainer title={t('home.title')} subtitle={t('home.subtitle')} />
}

export default HomePage
