import { Button, Skeleton, Stack, Typography } from '@mui/material'
import { useGetNotificationCounts } from '@src/api/notification-api'
import { useCanEditDocument } from '@src/components/Document/useCanEditDocument'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import { documentPaths } from '@src/containers/Documents/document-paths'
import { useFromHere } from '@src/hooks/useBackPath'
import { useRouteParam } from '@src/hooks/useRouteParam'
import { EVOLUTIVE_NOTE_FORM_ID } from '@src/types/form-template'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useClientNotes, useDeleteNote } from './ClientNotesTab-hooks'
import NoteCard from './components/NoteCard'

/** The file's evolution notes, as cards; a new one opens the document page. */
const ClientNotesTab = () => {
  const { t } = useTranslation()
  const clientId = useRouteParam('clientId')
  const fromHere = useFromHere()
  const canEditDocument = useCanEditDocument()
  const { notes, documents } = useClientNotes(clientId)
  const deleteNote = useDeleteNote()
  const { data: counts } = useGetNotificationCounts()

  const newNoteButton = (
    <Button
      variant="contained"
      startIcon={<Plus size={18} />}
      href={documentPaths.create(clientId, EVOLUTIVE_NOTE_FORM_ID)}
      state={fromHere}
    >
      {t('clients.notes.create')}
    </Button>
  )

  if (documents.error) return <ErrorAlert error={documents.error} onRetry={() => void documents.refetch()} />
  if (!notes) return <Skeleton variant="rounded" height={240} />

  if (notes.length === 0)
    return (
      <Stack spacing={2} sx={{ alignItems: 'center', py: 6 }}>
        <Typography color="text.secondary">{t('clients.notes.empty')}</Typography>
        {newNoteButton}
      </Stack>
    )

  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
        {newNoteButton}
      </Stack>
      {notes.map((note) => (
        <NoteCard
          key={note.id}
          note={note}
          canEdit={canEditDocument(note)}
          onDelete={(n) => void deleteNote(n)}
          notifications={counts?.byTarget.get(note.id)}
        />
      ))}
    </Stack>
  )
}

export default ClientNotesTab
