import type { ColumnDef, DataGridPageQueryParams, DataGridPageQueryResult } from '@ds/ui'
import { useGetExamples } from '@src/api/example-api'
import type { ExampleListEntry } from '@src/types/example'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { ExampleFiltersSchemaType } from './example-filters-schema'

export const useExampleEntries = ({
  filters,
  pagination,
}: DataGridPageQueryParams<ExampleListEntry, ExampleFiltersSchemaType>): DataGridPageQueryResult<ExampleListEntry> =>
  useGetExamples({ searchTerm: filters.searchTerm ?? '', offset: pagination.offset, limit: pagination.limit })

export const useExampleListColumns = (): ColumnDef<ExampleListEntry>[] => {
  const { t } = useTranslation()
  return useMemo<ColumnDef<ExampleListEntry>[]>(
    () => [
      {
        name: 'id',
        type: 'reference',
        header: t('example.fields.id'),
        href: (row) => `/examples/${row.id}`,
        isAdjusted: true,
      },
      {
        name: 'fullName',
        type: 'title',
        header: t('example.fields.fullName'),
        minWidth: 200,
        flexGrow: 1,
      },
      {
        name: 'email',
        header: t('example.fields.email'),
        minWidth: 240,
        flexGrow: 1,
      },
      {
        name: 'city',
        header: t('example.fields.city'),
        minWidth: 140,
      },
      {
        name: 'province',
        header: t('example.fields.province'),
        minWidth: 180,
        getValue: (row) => t(`provinces.${row.province}`),
      },
      {
        name: 'createdOn',
        type: 'dateonly',
        header: t('example.fields.createdOn'),
        minWidth: 130,
      },
    ],
    [t],
  )
}
