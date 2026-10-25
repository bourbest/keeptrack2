import { DataGridPage } from '@ds/ui'
import { useTranslation } from 'react-i18next'
import { exampleFiltersSchema } from './example-filters-schema'
import { useExampleEntries, useExampleListColumns } from './ExampleList-hooks'

const DEFAULT_LIMIT = 25

const ExampleList = () => {
  const { t } = useTranslation()
  const columns = useExampleListColumns()

  return (
    <DataGridPage
      schema={exampleFiltersSchema}
      searchField="searchTerm"
      useData={useExampleEntries}
      columns={columns}
      dataSourceIdKey="id"
      defaultLimit={DEFAULT_LIMIT}
      canChangePageSize
      searchPlaceholder={t('example.searchPlaceholder')}
    />
  )
}

export default ExampleList
