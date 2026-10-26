import { Box, ButtonBase, Stack, Typography } from '@mui/material'
import type { ControlType } from '@src/types/form-template'
import {
  Calendar,
  CircleDot,
  Heading,
  ListChecks,
  MapPin,
  Pilcrow,
  SquareCheck,
  SquareChevronDown,
  Table,
  TextAlignStart,
  TextCursorInput,
  Type,
  type LucideIcon,
} from 'lucide-react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { usePaletteDraggable } from './canvas-dnd'

/** The old app's palette, in its order. */
const PALETTE: { controlType: ControlType; Icon: LucideIcon }[] = [
  { controlType: 'input', Icon: TextCursorInput },
  { controlType: 'checkbox', Icon: SquareCheck },
  { controlType: 'textarea', Icon: TextAlignStart },
  { controlType: 'rich-text', Icon: Type },
  { controlType: 'radio-list', Icon: CircleDot },
  { controlType: 'checkbox-list', Icon: ListChecks },
  { controlType: 'combobox', Icon: SquareChevronDown },
  { controlType: 'date', Icon: Calendar },
  { controlType: 'title', Icon: Heading },
  { controlType: 'paragraph', Icon: Pilcrow },
  { controlType: 'address', Icon: MapPin },
  { controlType: 'table', Icon: Table },
]

interface PaletteTileProps {
  controlType: ControlType
  Icon: LucideIcon
  onAdd: (controlType: ControlType) => void
}

const PaletteTile = ({ controlType, Icon, onAdd }: PaletteTileProps) => {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  usePaletteDraggable(ref, controlType)

  return (
    // A div: Firefox does not drag a <button>.
    <ButtonBase
      ref={ref}
      component="div"
      onClick={() => onAdd(controlType)}
      sx={{
        justifyContent: 'flex-start',
        gap: 1,
        px: 1.5,
        py: 1,
        width: '100%',
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        bgcolor: 'background.paper',
        cursor: 'grab',
        '&:hover': { borderColor: 'primary.main' },
      }}
    >
      <Icon size={18} aria-hidden />
      <Typography variant="body2">{t(`enum.controlType.${controlType}`)}</Typography>
    </ButtonBase>
  )
}

/** Tiles dragged into a section (a copy), or clicked to add at the end of the selected section. */
const EditorPalette = ({ onAdd }: { onAdd: (controlType: ControlType) => void }) => {
  const { t } = useTranslation()

  return (
    <Stack spacing={1}>
      <Typography variant="subtitle2">{t('formTemplates.palette.title')}</Typography>
      <Typography variant="body2" color="text.secondary">
        {t('formTemplates.palette.hint')}
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gap: 1,
          gridTemplateColumns: { xs: 'repeat(auto-fill, minmax(150px, 1fr))', md: '1fr' },
        }}
      >
        {PALETTE.map(({ controlType, Icon }) => (
          <PaletteTile key={controlType} controlType={controlType} Icon={Icon} onAdd={onAdd} />
        ))}
      </Box>
    </Stack>
  )
}

export default EditorPalette
