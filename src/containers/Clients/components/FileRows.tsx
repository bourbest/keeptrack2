import { FormHelperText, IconButton, LinearProgress, Stack, Tooltip, Typography } from '@mui/material'
import ControlledDateField from '@src/components/Form/ControlledDateField'
import ControlledTextField from '@src/components/Form/ControlledTextField'
import { describeError } from '@src/errors/describe-error'
import { CircleCheck, X } from 'lucide-react'
import { useFieldArray, type Control } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import type { FilesSchemaType } from './files-schema'
import type { RowStatus } from './FilesDialog-hooks'

interface FileRowsProps {
  control: Control<FilesSchemaType>
  statuses: Record<string, RowStatus>
  canRemove: boolean
  showProgress: boolean
}

/** The rows of the files dialog: name, day, then progress and error under each. */
const FileRows = ({ control, statuses, canRemove, showProgress }: FileRowsProps) => {
  const { t } = useTranslation()
  const { fields, remove } = useFieldArray({ control, name: 'files', keyName: 'fieldKey' })

  return (
    <Stack spacing={2.5}>
      {fields.map((row, index) => {
        const status = statuses[row.key] ?? {}
        const isSending = status.progress !== undefined && !status.done && !status.error
        return (
          <Stack key={row.fieldKey} spacing={0.5}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'flex-start' } }}>
              <ControlledTextField
                control={control}
                name={`files.${index}.name`}
                label={t('clients.files.name')}
                required
                fullWidth
                disabled={status.done || isSending}
              />
              <ControlledDateField
                control={control}
                name={`files.${index}.documentDate`}
                label={t('clients.files.date')}
                required
                disabled={status.done || isSending}
                sx={{ width: { sm: 190 }, flexShrink: 0 }}
              />
              {status.done ? (
                <Tooltip title={t('clients.files.sent')}>
                  <Typography component="span" color="success.main" sx={{ p: 1, lineHeight: 0 }}>
                    <CircleCheck size={22} aria-label={t('clients.files.sent')} />
                  </Typography>
                </Tooltip>
              ) : (
                canRemove &&
                fields.length > 1 && (
                  <IconButton onClick={() => remove(index)} aria-label={t('clients.files.remove')} sx={{ mt: 0.5 }}>
                    <X size={18} />
                  </IconButton>
                )
              )}
            </Stack>
            {showProgress && (isSending || status.done) && (
              <LinearProgress
                variant="determinate"
                value={status.done ? 100 : (status.progress ?? 0) * 100}
                color={status.done ? 'success' : 'primary'}
              />
            )}
            {!!status.error && <FormHelperText error>{describeError(status.error, t).message}</FormHelperText>}
          </Stack>
        )
      })}
    </Stack>
  )
}

export default FileRows
