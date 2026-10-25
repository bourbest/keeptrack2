import * as yup from '@ds/core/yup'
import { PageContainer } from '@ds/ui'
import { useGetExample } from '@src/api/example-api'
import ExampleEditForm from './components/ExampleEdit/ExampleEditForm'
import { useTranslation } from 'react-i18next'

const idSchema = yup.number().integer().required()

const useExampleResource = ({ id }: { id: number }) => ({ example: useGetExample(id) })

const ExampleEditPage = () => {
  const { t } = useTranslation()

  return (
    <PageContainer
      params="id"
      paramsSchema={idSchema}
      usePrimary={useExampleResource}
      back={{ to: '/examples', label: t('example.backToList') }}
      overline={t('example.editTitle')}
      title={({ example }) => `${example.firstName} ${example.lastName}`}
      maxWidth="md"
    >
      {({ example }) => <ExampleEditForm example={example} />}
    </PageContainer>
  )
}

export default ExampleEditPage
