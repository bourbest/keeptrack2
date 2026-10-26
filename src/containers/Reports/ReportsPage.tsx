import { Skeleton } from '@mui/material'
import { useGetFormTemplates } from '@src/api/form-template-api'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import PageContainer from '@src/components/Layout/PageContainer'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import ReportForm from './components/ReportForm'
import { reportTemplates } from './report-templates'

/** The Excel report of a template's documents dated in a period. */
const ReportsPage = () => {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'fr'
  const { data: allTemplates, isPending, error, refetch } = useGetFormTemplates()
  const templates = useMemo(() => allTemplates && reportTemplates(allTemplates, language), [allTemplates, language])

  return (
    <PageContainer title={t('reports.title')} subtitle={t('reports.intro')}>
      {error && <ErrorAlert error={error} withTitle onRetry={() => void refetch()} />}
      {isPending && <Skeleton variant="rounded" height={320} />}
      {templates && <ReportForm templates={templates} />}
    </PageContainer>
  )
}

export default ReportsPage
