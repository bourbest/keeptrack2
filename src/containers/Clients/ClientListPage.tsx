import { Button, Checkbox, Link, Skeleton, TableBody, TableCell, TableHead, TableRow } from '@mui/material'
import { usePermissions } from '@src/components/Auth/usePermissions'
import { useClientChoiceLabel } from '@src/components/Client/useClientChoiceLabel'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import PageContainer from '@src/components/Layout/PageContainer'
import EmptyState from '@src/components/Table/EmptyState'
import ListFilters from '@src/components/Table/ListFilters'
import TableCard from '@src/components/Table/TableCard'
import { FROM_SM } from '@src/components/Table/table-cell-display'
import { useFromHere } from '@src/hooks/useBackPath'
import { Download, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { clientPaths } from './client-paths'
import ClientSelectionBar from './components/ClientSelectionBar'
import { PAGE_SIZE, useClientList, useClientListActions, useClientSelection } from './ClientListPage-hooks'

const ClientListPage = () => {
  const { t } = useTranslation()
  const { hasPermission } = usePermissions()
  const fromHere = useFromHere()
  const choiceLabel = useClientChoiceLabel()
  const { filters, searchInput, setSearchInput, setArchived, setPage, scope, clients } = useClientList()
  const { data: page, isPending, error, refetch } = clients
  const items = page?.items ?? []
  const selection = useClientSelection(items, scope)
  const actions = useClientListActions(selection.selectedIds, selection.clear)
  const canExport = hasPermission('clientFiles.readContent') && !filters.archived

  return (
    <PageContainer
      title={t('menus.clients')}
      actions={
        <>
          {canExport && (
            <Button
              variant="outlined"
              startIcon={<Download />}
              loading={actions.isExporting}
              onClick={actions.onExport}
            >
              {t('clients.list.export')}
            </Button>
          )}
          <Button variant="contained" startIcon={<Plus />} href={clientPaths.create()} state={fromHere}>
            {t('clients.list.create')}
          </Button>
        </>
      }
    >
      <ListFilters
        search={searchInput}
        onSearchChange={setSearchInput}
        searchLabel={t('clients.list.search')}
        archived={filters.archived}
        onArchivedChange={setArchived}
        viewLabel={t('clients.list.view')}
      />

      {error && <ErrorAlert error={error} withTitle onRetry={() => void refetch()} />}
      {isPending && <Skeleton variant="rounded" height={320} />}
      {page?.totalCount === 0 && (
        <EmptyState>
          {filters.search.trim()
            ? t('clients.list.noResult', { search: filters.search.trim() })
            : filters.archived
              ? t('clients.list.noArchived')
              : t('clients.list.noClient')}
        </EmptyState>
      )}
      {page && page.totalCount > 0 && (
        <TableCard
          sticky
          toolbar={
            <ClientSelectionBar
              count={selection.selectedIds.size}
              archived={filters.archived}
              disabled={actions.isBusy}
              onArchive={() => void actions.onArchive()}
              onRestore={actions.onRestore}
              onDelete={() => void actions.onDelete()}
            />
          }
          pagination={{ count: page.totalCount, page: filters.page, pageSize: PAGE_SIZE, onPageChange: setPage }}
        >
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox {...selection.allCheckboxProps(t('clients.list.selectAll'))} />
              </TableCell>
              <TableCell>{t('clients.firstName')}</TableCell>
              <TableCell>{t('clients.lastName')}</TableCell>
              <TableCell sx={FROM_SM}>{t('clients.type')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((client) => {
              const { firstName, lastName, clientTypeId } = client.values
              const name = `${firstName} ${lastName}`
              return (
                <TableRow key={client.id} hover selected={selection.selectedIds.has(client.id)}>
                  <TableCell padding="checkbox">
                    <Checkbox {...selection.rowCheckboxProps(client.id, t('clients.list.select', { name }))} />
                  </TableCell>
                  <TableCell>
                    <Link href={clientPaths.detail(client.id)} state={fromHere}>
                      {firstName}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Link href={clientPaths.detail(client.id)} state={fromHere}>
                      {lastName}
                    </Link>
                  </TableCell>
                  <TableCell sx={FROM_SM}>{choiceLabel('clientTypeId', clientTypeId)}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </TableCard>
      )}
    </PageContainer>
  )
}

export default ClientListPage
