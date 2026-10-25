import { DialogContent, DialogTitle } from '@mui/material'
import FormContainer from '@src/components/Form/FormContainer'
import { TranslatedError } from '@src/errors/translated-error'
import { useTranslation } from 'react-i18next'
import { filesSchema, type FileRowValues, type FilesSchemaType } from './files-schema'
import FileRows from './FileRows'
import { useRowStatuses } from './FilesDialog-hooks'

interface FilesDialogProps {
  /** `upload`: new files, rows can be removed and show their progress. `edit`: existing files. */
  mode: 'upload' | 'edit'
  rows: FileRowValues[]
  /** Sends or saves one row; `onProgress` takes the fraction sent. */
  saveRow: (row: FileRowValues, onProgress: (fraction: number) => void) => Promise<unknown>
  /** Closes with the number of rows once all are saved, nothing on cancel. */
  close: (count?: number) => void
}

/**
 * Name and day of each file, then everything sent in parallel. A row that fails shows why and stays; the next submit
 * sends the failed rows only.
 */
const FilesDialog = ({ mode, rows, saveRow, close }: FilesDialogProps) => {
  const { t } = useTranslation()
  const { statuses, update } = useRowStatuses()

  const onSubmit = async ({ files }: FilesSchemaType) => {
    const pending = files.filter((row) => !statuses[row.key]?.done)
    const results = await Promise.allSettled(
      pending.map(async (row) => {
        update(row.key, { progress: 0 })
        try {
          await saveRow(row, (progress) => update(row.key, { progress }))
          update(row.key, { done: true })
        } catch (error) {
          update(row.key, { error })
          throw error
        }
      }),
    )
    if (results.some((result) => result.status === 'rejected')) throw new TranslatedError('clients.files.someFailed')
    close(files.length)
  }

  return (
    <>
      <DialogTitle>{t(mode === 'upload' ? 'clients.files.uploadTitle' : 'clients.files.editTitle')}</DialogTitle>
      <DialogContent sx={{ '&&': { pt: 1 } }}>
        <FormContainer
          schema={filesSchema}
          defaultValues={{ files: rows }}
          submitLabel={mode === 'upload' ? t('clients.files.send') : undefined}
          successMessage={
            mode === 'upload' ? t('clients.files.uploaded', { count: rows.length }) : t('clients.files.saved')
          }
          onCancel={() => close()}
          onSubmit={onSubmit}
        >
          {({ control, formState }) => (
            <FileRows
              control={control}
              statuses={statuses}
              canRemove={mode === 'upload' && !formState.isSubmitting}
              showProgress={mode === 'upload'}
            />
          )}
        </FormContainer>
      </DialogContent>
    </>
  )
}

export default FilesDialog
