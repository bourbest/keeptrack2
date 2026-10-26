import {
  Alert,
  Button,
  Checkbox,
  Chip,
  Skeleton,
  Stack,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material'
import { useGetAccount, useGetBlockedFiles } from '@src/api/account-api'
import { useClientChoiceLabel } from '@src/components/Client/useClientChoiceLabel'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import PageContainer from '@src/components/Layout/PageContainer'
import EmptyState from '@src/components/Table/EmptyState'
import SelectionToolbar from '@src/components/Table/SelectionToolbar'
import TableCard from '@src/components/Table/TableCard'
import { FROM_MD, FROM_SM } from '@src/components/Table/table-cell-display'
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
          <Button startIcon={<ArrowLeft />} href={backPath} state={backState}>
            {t('common.back')}
          </Button>
          <Button variant="contained" startIcon={<Plus />} disabled={!blockedFiles} onClick={() => void onBlock()}>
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
      {blockedFiles?.length === 0 && <EmptyState>{t('blockedFiles.empty')}</EmptyState>}
      {!!blockedFiles?.length && (
        <TableCard
          toolbar={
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
          }
        >
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox {...selection.allCheckboxProps(t('blockedFiles.selectAll'))} />
              </TableCell>
              <TableCell>{t('clients.firstName')}</TableCell>
              <TableCell>{t('clients.lastName')}</TableCell>
              <TableCell sx={FROM_SM}>{t('clients.type')}</TableCell>
              <TableCell sx={FROM_MD}>{t('blockedFiles.address')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {blockedFiles.map(({ id, client }) => {
              const name = client
                ? `${client.values.firstName} ${client.values.lastName}`
                : t('blockedFiles.deletedFile')
              return (
                <TableRow key={id} hover selected={selection.selectedIds.has(id)}>
                  <TableCell padding="checkbox">
                    <Checkbox {...selection.rowCheckboxProps(id, t('blockedFiles.select', { name }))} />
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
                      <TableCell sx={FROM_SM}>{choiceLabel('clientTypeId', client.values.clientTypeId)}</TableCell>
                      <TableCell sx={FROM_MD}>{address(client)}</TableCell>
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
        </TableCard>
      )}
    </PageContainer>
  )
}

export default AccountBlockedFilesPage
