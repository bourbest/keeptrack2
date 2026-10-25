import PageContainer from '@src/components/Layout/PageContainer'
import { useTranslation } from 'react-i18next'

const FormTemplateListPage = () => {
  const { t } = useTranslation()

  return <PageContainer title={t('menus.formTemplates')} subtitle={t('common.comingSoon')} />
}

export default FormTemplateListPage
