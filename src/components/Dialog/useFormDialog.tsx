import { DialogContent, DialogTitle } from '@mui/material'
import FormContainer, { type FormContainerProps } from '@src/components/Form/FormContainer'
import { useOpenDialog } from '@src/contexts/dialog-context'
import { useCallback, type ReactNode } from 'react'
import type { AnyObjectSchema, InferType } from 'yup'

export type FormDialogOptions<TSchema extends AnyObjectSchema> = Omit<
  FormContainerProps<TSchema>,
  'onCancel' | 'id' | 'hideActions'
> & {
  title: ReactNode
}

/** `openForm(options)` resolves the submitted values once `onSubmit` succeeds, `undefined` on cancel or dismiss. */
export const useFormDialog = () => {
  const openDialog = useOpenDialog()

  return useCallback(
    <TSchema extends AnyObjectSchema>({ title, onSubmit, ...formProps }: FormDialogOptions<TSchema>) =>
      openDialog<InferType<TSchema>>((close) => (
        <>
          <DialogTitle>{title}</DialogTitle>
          {/* MUI zeroes the content top padding after a title, which clips the first field's floating label. */}
          <DialogContent sx={{ '&&': { pt: 1 } }}>
            <FormContainer
              {...formProps}
              onCancel={() => close()}
              onSubmit={async (values) => {
                await onSubmit(values)
                close(values)
              }}
            />
          </DialogContent>
        </>
      )),
    [openDialog],
  )
}
