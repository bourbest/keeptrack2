import { Box, Divider, IconButton, ListItemIcon, Menu, MenuItem, Tooltip } from '@mui/material'
import type { TemplateFormValues } from '@src/form-engine/template-schema'
import TemplateFieldInput from '@src/form-engine/TemplateFieldInput'
import { useLabel } from '@src/form-engine/useLabel'
import type { FormField } from '@src/types/form-template'
import { ArrowDown, ArrowRight, ArrowUp, EllipsisVertical, Lock, Trash2 } from 'lucide-react'
import { memo, useRef, useState } from 'react'
import type { Control } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { canMoveField, canRemoveField } from '../template-editor'
import { useFieldDnd } from './canvas-dnd'
import DropIndicator from './DropIndicator'
import type { CanvasActions } from './EditorFieldsTab-hooks'

interface CanvasFieldProps {
  field: FormField
  gridId: string
  gridIndex: number
  fieldIndex: number
  fieldCount: number
  sectionCount: number
  columnCount: number
  selected: boolean
  inError: boolean
  /** A form of its own, never submitted: the engine's controls need one. */
  control: Control<TemplateFormValues>
  actions: CanvasActions
}

/** A field as the document will show it, inert: click to select it, drag or use its menu to move it. */
const CanvasField = ({
  field,
  gridId,
  gridIndex,
  fieldIndex,
  fieldCount,
  sectionCount,
  columnCount,
  selected,
  inError,
  control,
  actions,
}: CanvasFieldProps) => {
  const { t } = useTranslation()
  const label = useLabel()
  const ref = useRef<HTMLDivElement>(null)
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const canMove = canMoveField(field)
  const { edge, isDragging } = useFieldDnd(ref, { fieldId: field.id, gridId, columnCount, canDrag: canMove })
  const typeLabel = t(`enum.controlType.${field.controlType}`)
  const name = label(field.labels)
    .replace(/<[^>]*>/g, '')
    .trim()
  const closeMenu = () => setMenuAnchor(null)
  const run = (action: () => void) => () => {
    closeMenu()
    action()
  }

  return (
    <Box
      ref={ref}
      data-node-id={field.id}
      onClick={(event) => event.stopPropagation()}
      sx={{ position: 'relative', height: '100%', opacity: isDragging ? 0.4 : 1, cursor: canMove ? 'grab' : 'pointer' }}
    >
      <Box
        role="button"
        tabIndex={0}
        aria-pressed={selected}
        aria-label={name ? `${typeLabel} · ${name}` : typeLabel}
        aria-invalid={inError || undefined}
        onClick={() => actions.select(field.id)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          actions.select(field.id)
        }}
        sx={{
          height: '100%',
          p: 1,
          pr: 5,
          borderRadius: 1,
          border: 2,
          borderColor: selected ? 'primary.main' : inError ? 'error.main' : 'transparent',
          bgcolor: selected ? 'action.selected' : undefined,
          '&:hover': { borderColor: selected ? 'primary.main' : inError ? 'error.main' : 'divider' },
          '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: 2 },
        }}
      >
        <Box inert sx={{ pointerEvents: 'none' }}>
          <TemplateFieldInput field={field} control={control} />
        </Box>
      </Box>
      <Box sx={{ position: 'absolute', top: 4, right: 4 }}>
        {canMove || canRemoveField(field) ? (
          <IconButton
            size="small"
            aria-label={t('formTemplates.canvas.fieldActions', { name: name || typeLabel })}
            aria-haspopup="menu"
            onClick={(event) => setMenuAnchor(event.currentTarget)}
          >
            <EllipsisVertical size={18} />
          </IconButton>
        ) : (
          <Tooltip title={t('formTemplates.canvas.systemField')}>
            <Box sx={{ display: 'flex', p: 0.75, color: 'text.secondary' }} tabIndex={0}>
              <Lock size={16} aria-label={t('formTemplates.canvas.systemField')} />
            </Box>
          </Tooltip>
        )}
      </Box>
      <Menu anchorEl={menuAnchor} open={!!menuAnchor} onClose={closeMenu}>
        <MenuItem disabled={fieldIndex === 0} onClick={run(() => actions.moveFieldBy(field.id, -1))}>
          <ListItemIcon>
            <ArrowUp size={18} />
          </ListItemIcon>
          {t('formTemplates.canvas.moveUp')}
        </MenuItem>
        <MenuItem disabled={fieldIndex === fieldCount - 1} onClick={run(() => actions.moveFieldBy(field.id, 1))}>
          <ListItemIcon>
            <ArrowDown size={18} />
          </ListItemIcon>
          {t('formTemplates.canvas.moveDown')}
        </MenuItem>
        {sectionCount > 1 && <Divider />}
        {Array.from({ length: sectionCount }, (_, index) => index)
          .filter((index) => index !== gridIndex)
          .map((index) => (
            <MenuItem key={index} onClick={run(() => actions.moveFieldToSection(field.id, index))}>
              <ListItemIcon>
                <ArrowRight size={18} />
              </ListItemIcon>
              {t('formTemplates.canvas.moveToSection', { number: index + 1 })}
            </MenuItem>
          ))}
        <Divider />
        <MenuItem onClick={run(() => actions.deleteField(field.id))} sx={{ color: 'error.main' }}>
          <ListItemIcon sx={{ color: 'inherit' }}>
            <Trash2 size={18} />
          </ListItemIcon>
          {t('common.delete')}
        </MenuItem>
      </Menu>
      {edge && <DropIndicator edge={edge} />}
    </Box>
  )
}

/** The canvas re-renders on each keystroke of the attributes: only the edited field's rendering changes. */
const isSame = (previous: CanvasFieldProps, next: CanvasFieldProps) =>
  (Object.keys(next) as (keyof CanvasFieldProps)[]).every((key) =>
    key === 'field' ? JSON.stringify(previous.field) === JSON.stringify(next.field) : previous[key] === next[key],
  )

export default memo(CanvasField, isSame)
