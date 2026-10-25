import { Box } from '@mui/material'
import { EditorContent } from '@tiptap/react'
import { richTextContentSx } from './rich-text-styles'
import { useRichTextEditor, type RichTextEditorOptions } from './RichTextEditor-hooks'
import RichTextToolbar from './RichTextToolbar'

export interface RichTextEditorProps extends RichTextEditorOptions {
  /** Pixels, toolbar excluded. */
  minHeight: number
}

/** Loaded lazily by `ControlledRichText`: Tiptap weighs ~130 kB gzip. */
const RichTextEditor = ({ minHeight, ...options }: RichTextEditorProps) => {
  const editor = useRichTextEditor(options)

  return (
    <Box
      sx={{
        border: 1,
        borderColor: options.invalid ? 'error.main' : 'divider',
        borderRadius: 1,
        '&:focus-within': { borderColor: options.invalid ? 'error.main' : 'primary.main', boxShadow: 1 },
        opacity: options.disabled ? 0.6 : 1,
      }}
    >
      <RichTextToolbar editor={editor} disabled={options.disabled} />
      <Box
        component={EditorContent}
        editor={editor}
        sx={{ ...richTextContentSx, '& .tiptap': { minHeight, px: 1.5, py: 1, outline: 'none' } }}
      />
    </Box>
  )
}

export default RichTextEditor
