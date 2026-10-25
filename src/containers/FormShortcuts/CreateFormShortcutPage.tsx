import PageContainer from '@src/components/Layout/PageContainer'
import { useTranslation } from 'react-i18next'
import FormShortcutForm from './components/FormShortcutForm'

const CreateFormShortcutPage = () => {
  const { t } = useTranslation()

  return (
    <PageContainer title={t('formShortcuts.createTitle')}>
      <FormShortcutForm />
    </PageContainer>
  )
}

export default CreateFormShortcutPage
