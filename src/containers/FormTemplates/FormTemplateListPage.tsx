import {
  Button,
  Checkbox,
  Chip,
  Link,
  Skeleton,
  Stack,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
} from '@mui/material'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import PageContainer from '@src/components/Layout/PageContainer'
import EmptyState from '@src/components/Table/EmptyState'
import ListFilters from '@src/components/Table/ListFilters'
import SelectionToolbar from '@src/components/Table/SelectionToolbar'
import TableCard from '@src/components/Table/TableCard'
import { useSelection } from '@src/components/Table/useSelection'
import { useFromHere } from '@src/hooks/useBackPath'
import { Archive, ArchiveRestore, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { formTemplatePaths } from './form-template-paths'
import { PAGE_SIZE, useFormTemplateList, useFormTemplateListActions } from './FormTemplateListPage-hooks'

/** Templates by name, active or archived; system ones cannot be archived, so they cannot be checked. */
const FormTemplateListPage = () => {
  const { t } = useTranslation()
  const fromHere = useFromHere()
  const list = useFormTemplateList()
  const { filters, items, totalCount } = list
  const { isPending, error, refetch } = list.templates
  const selection = useSelection(items.filter((template) => !template.isSystem).map((template) => template.id))
  const actions = useFormTemplateListActions(selection.selectedIds, selection.clear)

  return (
    <PageContainer
      title={t('menus.formTemplates')}
      actions={
        <Button variant="contained" startIcon={<Plus />} href={formTemplatePaths.create()} state={fromHere}>
          {t('formTemplates.list.create')}
        </Button>
      }
    >
      <ListFilters
        search={list.searchInput}
        onSearchChange={list.setSearchInput}
        searchLabel={t('formTemplates.list.search')}
        archived={filters.archived}
        onArchivedChange={list.setArchived}
        viewLabel={t('formTemplates.list.view')}
      />

      {error && <ErrorAlert error={error} withTitle onRetry={() => void refetch()} />}
      {isPending && <Skeleton variant="rounded" height={320} />}
      {totalCount === 0 && (
        <EmptyState>
          {filters.search.trim()
            ? t('formTemplates.list.noResult', { search: filters.search.trim() })
            : filters.archived
              ? t('formTemplates.list.noArchived')
              : t('formTemplates.list.noTemplate')}
        </EmptyState>
      )}
      {!!totalCount && (
        <TableCard
          toolbar={
            <SelectionToolbar count={selection.selectedIds.size}>
              {filters.archived ? (
                <Button
                  size="small"
                  startIcon={<ArchiveRestore size={16} />}
                  disabled={actions.isBusy}
                  onClick={actions.onRestore}
                >
                  {t('formTemplates.list.restore')}
                </Button>
              ) : (
                <Button
                  size="small"
                  startIcon={<Archive size={16} />}
                  disabled={actions.isBusy}
                  onClick={() => void actions.onArchive()}
                >
                  {t('formTemplates.list.archive')}
                </Button>
              )}
            </SelectionToolbar>
          }
          pagination={{ count: totalCount, page: filters.page, pageSize: PAGE_SIZE, onPageChange: list.setPage }}
        >
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox {...selection.allCheckboxProps(t('formTemplates.list.selectAll'))} />
              </TableCell>
              <TableCell>{t('formTemplates.list.name')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((template) => {
              const checkbox = (
                <Checkbox
                  {...selection.rowCheckboxProps(template.id, t('formTemplates.list.select', { name: template.name }))}
                />
              )
              return (
                <TableRow key={template.id} hover selected={selection.selectedIds.has(template.id)}>
                  <TableCell padding="checkbox">
                    {template.isSystem ? (
                      <Tooltip title={t('formTemplates.list.systemNotArchivable')}>
                        <span>{checkbox}</span>
                      </Tooltip>
                    ) : (
                      checkbox
                    )}
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                      <Link href={formTemplatePaths.detail(template.id)} state={fromHere}>
                        {template.name}
                      </Link>
                      {template.isSystem && <Chip size="small" label={t('formTemplates.system')} />}
                    </Stack>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </TableCard>
      )}
    </PageContainer>
  )
}

export default FormTemplateListPage
