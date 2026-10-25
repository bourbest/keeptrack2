import { Divider, IconButton, Stack, Tooltip } from '@mui/material'
import { useEditorState, type Editor } from '@tiptap/react'
import {
  Bold,
  Italic,
  Link,
  List,
  ListIndentDecrease,
  ListIndentIncrease,
  ListOrdered,
  RemoveFormatting,
  Strikethrough,
  Underline,
  type LucideIcon,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { shiftIndent } from './rich-text-extensions'
import { useLinkDialog } from './RichTextToolbar-hooks'

interface ToolbarButtonProps {
  label: string
  icon: LucideIcon
  active?: boolean
  disabled?: boolean
  onClick: () => void
}

const ToolbarButton = ({ label, icon: Icon, active, disabled, onClick }: ToolbarButtonProps) => (
  <Tooltip title={label}>
    <span>
      <IconButton
        size="small"
        aria-label={label}
        aria-pressed={active}
        color={active ? 'primary' : 'default'}
        disabled={disabled}
        // Keeps the editor's selection.
        onMouseDown={(event) => event.preventDefault()}
        onClick={onClick}
      >
        <Icon size={16} />
      </IconButton>
    </span>
  </Tooltip>
)

/** The old Quill toolbar: marks, lists, indent, link, clear. */
const RichTextToolbar = ({ editor, disabled }: { editor: Editor; disabled?: boolean }) => {
  const { t } = useTranslation()
  const editLink = useLinkDialog(editor)
  const active = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      orderedList: e.isActive('orderedList'),
      bulletList: e.isActive('bulletList'),
      link: e.isActive('link'),
    }),
  })
  const run = () => editor.chain().focus()

  return (
    <Stack
      direction="row"
      role="toolbar"
      aria-label={t('richText.toolbar')}
      sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 0.25, p: 0.5, borderBottom: 1, borderColor: 'divider' }}
    >
      <ToolbarButton
        label={t('richText.bold')}
        icon={Bold}
        active={active.bold}
        disabled={disabled}
        onClick={() => run().toggleBold().run()}
      />
      <ToolbarButton
        label={t('richText.italic')}
        icon={Italic}
        active={active.italic}
        disabled={disabled}
        onClick={() => run().toggleItalic().run()}
      />
      <ToolbarButton
        label={t('richText.underline')}
        icon={Underline}
        active={active.underline}
        disabled={disabled}
        onClick={() => run().toggleUnderline().run()}
      />
      <ToolbarButton
        label={t('richText.strike')}
        icon={Strikethrough}
        active={active.strike}
        disabled={disabled}
        onClick={() => run().toggleStrike().run()}
      />
      <Divider orientation="vertical" flexItem />
      <ToolbarButton
        label={t('richText.orderedList')}
        icon={ListOrdered}
        active={active.orderedList}
        disabled={disabled}
        onClick={() => run().toggleOrderedList().run()}
      />
      <ToolbarButton
        label={t('richText.bulletList')}
        icon={List}
        active={active.bulletList}
        disabled={disabled}
        onClick={() => run().toggleBulletList().run()}
      />
      <ToolbarButton
        label={t('richText.outdent')}
        icon={ListIndentDecrease}
        disabled={disabled}
        onClick={() => shiftIndent(editor, -1)}
      />
      <ToolbarButton
        label={t('richText.indent')}
        icon={ListIndentIncrease}
        disabled={disabled}
        onClick={() => shiftIndent(editor, 1)}
      />
      <Divider orientation="vertical" flexItem />
      <ToolbarButton
        label={t('richText.link')}
        icon={Link}
        active={active.link}
        disabled={disabled}
        onClick={editLink}
      />
      <ToolbarButton
        label={t('richText.clear')}
        icon={RemoveFormatting}
        disabled={disabled}
        onClick={() => run().unsetAllMarks().clearNodes().run()}
      />
    </Stack>
  )
}

export default RichTextToolbar
