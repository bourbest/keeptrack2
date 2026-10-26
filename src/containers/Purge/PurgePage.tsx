import { Button, Link, Skeleton, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { useGetPurgeCandidates } from '@src/api/client-api'
import { useClientChoiceLabel } from '@src/components/Client/useClientChoiceLabel'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import PageContainer from '@src/components/Layout/PageContainer'
import EmptyState from '@src/components/Table/EmptyState'
import TableCard from '@src/components/Table/TableCard'
import { FROM_SM } from '@src/components/Table/table-cell-display'
import { clientPaths } from '@src/containers/Clients/client-paths'
import { useFromHere } from '@src/hooks/useBackPath'
import { useFormatDay } from '@src/hooks/useFormatDay'
import { toDateOnly } from '@src/types/date-only'
import { Trash2 } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { sortPurgeCandidates } from './purge-candidates'
import { usePurge } from './PurgePage-hooks'

/**
 * The client files, active or archived, untouched for 7 years, and their permanent deletion. The server recomputes the
 * candidates when it purges: the toast counts what it deleted.
 */
const PurgePage = () => {
  const { t } = useTranslation()
  const fromHere = useFromHere()
  const formatDay = useFormatDay()
  const choiceLabel = useClientChoiceLabel()
  const { data: unsorted, isPending, error, refetch } = useGetPurgeCandidates()
  const candidates = useMemo(() => unsorted && sortPurgeCandidates(unsorted), [unsorted])
  const count = candidates?.length ?? 0
  const purge = usePurge(count)

  return (
    <PageContainer
      title={t('menus.purge')}
      actions={
        <Button
          variant="contained"
          color="error"
          startIcon={<Trash2 />}
          disabled={count === 0}
          loading={purge.isPurging}
          onClick={() => void purge.onPurge()}
        >
          {t('purge.purge')}
        </Button>
      }
    >
      <Typography sx={{ mb: 2 }}>{t('purge.intro')}</Typography>
      {purge.error && <ErrorAlert error={purge.error} withTitle />}
      {error && <ErrorAlert error={error} withTitle onRetry={() => void refetch()} />}
      {isPending && <Skeleton variant="rounded" height={240} />}
      {candidates?.length === 0 && <EmptyState>{t('purge.empty')}</EmptyState>}
      {!!candidates?.length && (
        <>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            {t('purge.count', { count })}
          </Typography>
          <TableCard>
            <TableHead>
              <TableRow>
                <TableCell>{t('clients.firstName')}</TableCell>
                <TableCell>{t('clients.lastName')}</TableCell>
                <TableCell sx={FROM_SM}>{t('clients.type')}</TableCell>
                <TableCell>{t('purge.lastModified')}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {candidates.map((candidate) => (
                <TableRow key={candidate.id} hover>
                  <TableCell>
                    <Link href={clientPaths.detail(candidate.id)} state={fromHere}>
                      {candidate.firstName}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Link href={clientPaths.detail(candidate.id)} state={fromHere}>
                      {candidate.lastName}
                    </Link>
                  </TableCell>
                  <TableCell sx={FROM_SM}>{choiceLabel('clientTypeId', candidate.clientTypeId)}</TableCell>
                  <TableCell>{formatDay(toDateOnly(candidate.lastModifiedOn))}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </TableCard>
        </>
      )}
    </PageContainer>
  )
}

export default PurgePage
