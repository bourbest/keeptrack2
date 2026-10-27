import { Box, Button, Card, CardActions, CardContent, Chip, Stack, Typography } from '@mui/material'
import TooltipIconButton from '@src/components/Layout/TooltipIconButton'
import { useOrganismRoleLabel } from '@src/components/Account/useOrganismRoleLabel'
import { fromQuillHtml } from '@src/components/Form/quill-html'
import { richTextContentSx } from '@src/components/Form/rich-text-styles'
import { documentPaths } from '@src/containers/Documents/document-paths'
import HtmlContent from '@src/form-engine/HtmlContent'
import { useFromHere } from '@src/hooks/useBackPath'
import { useFormatDay } from '@src/hooks/useFormatDay'
import type { ClientDocument } from '@src/types/client-document'
import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TargetNotifications } from '@src/types/notification'
import { useOverflow } from './NoteCard-hooks'
import NotificationChip from './NotificationChip'

const COLLAPSED_HEIGHT = 300

type NoteCardProps = { note: ClientDocument } & (
  | {
      print?: false
      /** The user may change and delete it (`canEditDocument`). */
      canEdit: boolean
      onDelete: (note: ClientDocument) => void
      /** Its unread notifications. */
      notifications: TargetNotifications | undefined
    }
  | {
      /** Unfolded, without actions nor notifications. */
      print: true
      canEdit?: never
      onDelete?: never
      notifications?: never
    }
)

/** An evolution note: who wrote it, when and for how long, then its text, folded when it is long. */
const NoteCard = ({ note, print = false, canEdit = false, onDelete, notifications }: NoteCardProps) => {
  const { t } = useTranslation()
  const formatDay = useFormatDay()
  const roleLabel = useOrganismRoleLabel()
  const fromHere = useFromHere()
  const [expanded, setExpanded] = useState(false)
  const { ref, overflows } = useOverflow(COLLAPSED_HEIGHT)
  const role = roleLabel(note.authorRole)
  const minutes = typeof note.values.minutes === 'string' ? note.values.minutes.trim() : ''
  const html = typeof note.values.note === 'string' ? note.values.note : ''
  const isFoldable = overflows && !print
  const isFolded = isFoldable && !expanded
  const date = formatDay(note.documentDate)

  return (
    // An article: each note is a self-contained entry of the file's feed.
    <Card variant="outlined" component="article">
      <CardContent sx={{ pb: 1 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
          <Stack sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography variant="subtitle2">{date}</Typography>
            <Typography variant="body2" color="text.secondary">
              {[
                role ? `${note.authorName} (${role})` : note.authorName,
                minutes && t('clients.notes.minutes', { minutes }),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Typography>
          </Stack>
          <NotificationChip targetId={note.id} notifications={notifications} />
          {note.status === 'draft' && <Chip size="small" color="warning" label={t('enum.documentStatus.draft')} />}
          {canEdit && (
            <>
              <TooltipIconButton
                title={t('common.edit')}
                aria-label={t('clients.notes.editNamed', { date })}
                href={documentPaths.detail(note.id)}
                state={fromHere}
              >
                <Pencil />
              </TooltipIconButton>
              <TooltipIconButton
                title={t('common.delete')}
                aria-label={t('clients.notes.deleteNamed', { date })}
                onClick={() => onDelete?.(note)}
              >
                <Trash2 />
              </TooltipIconButton>
            </>
          )}
        </Stack>
        <Box
          sx={{
            position: 'relative',
            overflow: 'hidden',
            maxHeight: isFolded ? COLLAPSED_HEIGHT : 'none',
            // Fades the last lines out when folded.
            '&::after': isFolded
              ? {
                  content: '""',
                  position: 'absolute',
                  insetInline: 0,
                  bottom: 0,
                  height: 64,
                  background: (theme) => `linear-gradient(transparent, ${theme.palette.background.paper})`,
                }
              : undefined,
          }}
        >
          <Box ref={ref}>
            <HtmlContent html={fromQuillHtml(html)} sx={richTextContentSx} />
          </Box>
        </Box>
      </CardContent>
      {isFoldable && (
        <CardActions sx={{ pt: 0 }}>
          <Button size="small" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>
            {expanded ? t('clients.notes.showLess') : t('clients.notes.showMore')}
          </Button>
        </CardActions>
      )}
    </Card>
  )
}

export default NoteCard
