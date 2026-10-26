import { Box, Skeleton } from '@mui/material'
import { useGetFormTemplate } from '@src/api/form-template-api'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import { useRouteParam } from '@src/hooks/useRouteParam'
import FormTemplateEditor from './components/FormTemplateEditor'

/** A 403 or 404 replaces the page (`useGetFormTemplate`). */
const EditFormTemplatePage = () => {
  const formTemplateId = useRouteParam('formTemplateId')
  const { data: template, error, refetch } = useGetFormTemplate(formTemplateId)

  if (template) return <FormTemplateEditor key={template.id} template={template} />
  return (
    <Box sx={{ maxWidth: 1600, mx: 'auto', p: { xs: 2, md: 3 } }}>
      {error ? (
        <ErrorAlert error={error} withTitle onRetry={() => void refetch()} />
      ) : (
        <Skeleton variant="rounded" height={480} />
      )}
    </Box>
  )
}

export default EditFormTemplatePage
