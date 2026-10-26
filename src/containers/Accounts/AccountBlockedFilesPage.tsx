import {
  Alert,
  Button,
  Checkbox,
  Chip,
  Paper,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { useGetAccount, useGetBlockedFiles } from '@src/api/account-api'
import { useClientChoiceLabel } from '@src/components/Client/useClientChoiceLabel'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import PageContainer from '@src/components/Layout/PageContainer'
import SelectionToolbar from '@src/components/Table/SelectionToolbar'
import { useSelection } from '@src/components/Table/useSelection'
import { useBackPath } from '@src/hooks/useBackPath'
import { useRouteParam } from '@src/hooks/useRouteParam'
import type { Client } from '@src/types/client'
import { ArrowLeft, LockOpen, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { accountPaths } from './account-paths'
import { useBlockFileDialog, useUnblockSelected } from './AccountBlockedFilesPage-hooks'

/**
 * The client files an account must not see. A deleted file stays listed (the server joins `null`) so that its block
 * can be removed. The blocked user's session keeps its list until they sign in again.
 */
const AccountBlockedFilesPage = () => {
  const { t } = useTranslation()
  const accountId = useRouteParam('accountId')
  const { backPath, backState } = useBackPath(accountPaths.list())
  const choiceLabel = useClientChoiceLabel()
  const { data: account } = useGetAccount(accountId)
  const { data: blockedFiles, isPending, error, refetch } = useGetBlockedFiles(accountId)
  const selection = useSelection(blockedFiles?.map((blocked) => blocked.id) ?? [])
  const { onUnblock, isUnblocking } = useUnblockSelected(accountId, selection.selectedIds, selection.clear)
  const onBlock = useBlockFileDialog(accountId, blockedFiles ?? [])

  const address = ({ values }: Client) => {
    const { civicNumber, streetName, app, city } = values.address
    const street = [civicNumber, streetName].filter(Boolean).join(' ')
    return [street, app && t('formEngine.address.appShort', { app }), city].filter(Boolean).join(', ')
  }

  return (
    <PageContainer
      title={t('blockedFiles.title')}
      subtitle={account && `${account.firstName} ${account.lastName}`}
      actions={
        <>
          <Button startIcon={<ArrowLeft size={18} />} href={backPath} state={backState}>
            {t('common.back')}
          </Button>
          <Button
            variant="contained"
            startIcon={<Plus size={18} />}
            disabled={!blockedFiles}
            onClick={() => void onBlock()}
          >
            {t('blockedFiles.add')}
          </Button>
        </>
      }
    >
      <Alert severity="info" sx={{ mb: 2 }}>
        {t('blockedFiles.note')}
      </Alert>
      {error && <ErrorAlert error={error} withTitle onRetry={() => void refetch()} />}
      {isPending && <Skeleton variant="rounded" height={240} />}
      {blockedFiles?.length === 0 && (
        <Typography color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>
          {t('blockedFiles.empty')}
        </Typography>
      )}
      {!!blockedFiles?.length && (
        <Paper variant="outlined">
          {selection.selectedIds.size > 0 && (
            <SelectionToolbar count={selection.selectedIds.size}>
              <Button
                size="small"
                startIcon={<LockOpen size={16} />}
                disabled={isUnblocking}
                onClick={() => void onUnblock()}
              >
                {t('blockedFiles.unblock')}
              </Button>
            </SelectionToolbar>
          )}
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell padding="checkbox">
                    <Checkbox
                      checked={selection.isAllSelected}
                      indeterminate={selection.selectedIds.size > 0 && !selection.isAllSelected}
                      onChange={selection.toggleAll}
                      slotProps={{ input: { 'aria-label': t('blockedFiles.selectAll') } }}
                    />
                  </TableCell>
                  <TableCell>{t('clients.firstName')}</TableCell>
                  <TableCell>{t('clients.lastName')}</TableCell>
                  <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>{t('clients.type')}</TableCell>
                  <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{t('blockedFiles.address')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {blockedFiles.map(({ id, client }) => {
                  const selected = selection.selectedIds.has(id)
                  const name = client
                    ? `${client.values.firstName} ${client.values.lastName}`
                    : t('blockedFiles.deletedFile')
                  return (
                    <TableRow key={id} hover selected={selected}>
                      <TableCell padding="checkbox">
                        <Checkbox
                          checked={selected}
                          onChange={() => selection.toggle(id)}
                          slotProps={{ input: { 'aria-label': t('blockedFiles.select', { name }) } }}
                        />
                      </TableCell>
                      {client ? (
                        <>
                          <TableCell>{client.values.firstName}</TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                              <span>{client.values.lastName}</span>
                              {client.isArchived && <Chip size="small" label={t('blockedFiles.archived')} />}
                            </Stack>
                          </TableCell>
                          <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                            {choiceLabel('clientTypeId', client.values.clientTypeId)}
                          </TableCell>
                          <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{address(client)}</TableCell>
                        </>
                      ) : (
                        <TableCell colSpan={4} sx={{ color: 'text.secondary', fontStyle: 'italic' }}>
                          {t('blockedFiles.deletedFile')}
                        </TableCell>
                      )}
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}
    </PageContainer>
  )
}

export default AccountBlockedFilesPage
