import { Box, ButtonBase, Grid, IconButton, Paper, Stack, Typography } from '@mui/material'
import TooltipIconButton from '@src/components/Layout/TooltipIconButton'
import type { FormGrid } from '@src/types/form-template'
import { ArrowDown, ArrowUp, GripVertical, Trash2 } from 'lucide-react'
import { useId, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { canRemoveGrid } from '../template-editor'
import { useSectionDnd } from './canvas-dnd'
import DropIndicator from './DropIndicator'
import type { CanvasActions } from './EditorFieldsTab-hooks'

interface CanvasSectionProps {
  grid: FormGrid
  index: number
  count: number
  selected: boolean
  inError: boolean
  actions: CanvasActions
  /** Its fields, each in a `Grid` item. */
  children: ReactNode
}

/** A section, a group named by its title: its header (select, drag handle, move, delete) and its fields on `columnCount` columns. */
const CanvasSection = ({ grid, index, count, selected, inError, actions, children }: CanvasSectionProps) => {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  const handleRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const { edge, isOverEnd, isDragging } = useSectionDnd(ref, handleRef, grid.id)
  const title = t('formTemplates.canvas.section', { number: index + 1, count: grid.columnCount })
  const removable = canRemoveGrid(grid)

  return (
    <Paper
      ref={ref}
      variant="outlined"
      role="group"
      aria-labelledby={titleId}
      data-node-id={grid.id}
      sx={{
        position: 'relative',
        opacity: isDragging ? 0.4 : 1,
        borderWidth: 2,
        borderColor: selected ? 'primary.main' : inError ? 'error.main' : 'divider',
      }}
    >
      <Stack
        direction="row"
        spacing={0.5}
        sx={{
          alignItems: 'center',
          px: 1,
          py: 0.5,
          borderBottom: 1,
          borderColor: 'divider',
          bgcolor: selected ? 'action.selected' : 'action.hover',
        }}
      >
        <Box
          ref={handleRef}
          aria-hidden
          sx={{ display: 'flex', cursor: 'grab', color: 'text.secondary', p: 0.5 }}
          title={t('formTemplates.canvas.dragSection')}
        >
          <GripVertical />
        </Box>
        <ButtonBase
          onClick={() => actions.select(grid.id)}
          aria-pressed={selected}
          aria-invalid={inError || undefined}
          sx={{ flexGrow: 1, justifyContent: 'flex-start', borderRadius: 1, px: 0.5, py: 0.5 }}
        >
          <Typography id={titleId} variant="subtitle2" component="span" color={inError ? 'error' : undefined}>
            {title}
          </Typography>
        </ButtonBase>
        {index > 0 && (
          <IconButton
            size="small"
            aria-label={t('formTemplates.canvas.sectionUp', { number: index + 1 })}
            onClick={() => actions.moveSectionBy(grid.id, -1)}
          >
            <ArrowUp />
          </IconButton>
        )}
        {index < count - 1 && (
          <IconButton
            size="small"
            aria-label={t('formTemplates.canvas.sectionDown', { number: index + 1 })}
            onClick={() => actions.moveSectionBy(grid.id, 1)}
          >
            <ArrowDown />
          </IconButton>
        )}
        <TooltipIconButton
          title={
            removable
              ? ''
              : grid.isSystem
                ? t('formTemplates.canvas.systemSection')
                : t('formTemplates.canvas.sectionHasSystemField')
          }
          size="small"
          disabled={!removable}
          aria-label={t('formTemplates.canvas.deleteSection', { number: index + 1 })}
          onClick={() => actions.deleteSection(grid.id)}
        >
          <Trash2 />
        </TooltipIconButton>
      </Stack>
      <Box
        onClick={() => actions.select(grid.id)}
        sx={{
          p: 2,
          minHeight: 88,
          bgcolor: isOverEnd ? 'action.hover' : undefined,
          transition: 'background-color .1s',
        }}
      >
        {grid.fields.length > 0 ? (
          <Grid container spacing={2} role="list">
            {children}
          </Grid>
        ) : (
          <Typography color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
            {t('formTemplates.canvas.emptySection')}
          </Typography>
        )}
      </Box>
      {edge && <DropIndicator edge={edge} />}
    </Paper>
  )
}

export default CanvasSection
