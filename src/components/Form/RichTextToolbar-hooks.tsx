import { useFormDialog } from '@src/components/Dialog/useFormDialog'
import type { Editor } from '@tiptap/react'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import ControlledTextField from './ControlledTextField'
import { linkSchema } from './link-schema'

/** Asks for the URL of the link under the selection; an empty URL removes the link. */
export const useLinkDialog = (editor: Editor) => {
  const { t } = useTranslation()
  const openForm = useFormDialog()

  return useCallback(async () => {
    const values = await openForm({
      title: t('richText.linkTitle'),
      schema: linkSchema,
      defaultValues: { url: (editor.getAttributes('link').href as string | undefined) ?? '' },
      submitLabel: t('common.confirm'),
      successMessage: false,
      onSubmit: () => {},
      children: ({ control }) => (
        <ControlledTextField control={control} name="url" label={t('richText.linkUrl')} fullWidth autoFocus />
      ),
    })
    if (!values) return
    const chain = editor.chain().focus().extendMarkRange('link')
    if (values.url) chain.setLink({ href: values.url }).run()
    else chain.unsetLink().run()
  }, [editor, openForm, t])
}
