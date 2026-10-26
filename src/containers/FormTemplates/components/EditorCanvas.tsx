import { Button, Grid, Stack, useMediaQuery, type SxProps, type Theme } from '@mui/material'
import type { TemplateFormValues } from '@src/form-engine/template-schema'
import type { FormGrid } from '@src/types/form-template'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import type { Control } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useCanvasAutoScroll } from './canvas-dnd'
import { useRevealNode } from './EditorCanvas-hooks'
import CanvasField from './CanvasField'
import CanvasSection from './CanvasSection'
import type { CanvasActions } from './EditorFieldsTab-hooks'
import type { useEditorSelection } from './FormTemplateEditor-hooks'

interface EditorCanvasProps {
  grids: FormGrid[]
  selectedId: string | undefined
  idsInError: ReadonlySet<string>
  reveal: ReturnType<typeof useEditorSelection>['reveal']
  previewControl: Control<TemplateFormValues>
  actions: CanvasActions
  sx?: SxProps<Theme>
}

/** The sections stacked, their fields rendered as in a document; "Add a section" at the end. */
const EditorCanvas = ({ grids, selectedId, idsInError, reveal, previewControl, actions, sx }: EditorCanvasProps) => {
  const { t } = useTranslation()
  // State, not a ref: the effects need the element once mounted.
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  // The panes sit side by side from `md`, where the canvas scrolls on its own (see EditorFieldsTab).
  const isSideBySide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'))
  useCanvasAutoScroll(container, isSideBySide)
  useRevealNode(container, reveal)

  return (
    <Stack ref={setContainer} spacing={2} sx={sx}>
      {grids.map((grid, gridIndex) => (
        <CanvasSection
          key={grid.id}
          grid={grid}
          index={gridIndex}
          count={grids.length}
          selected={selectedId === grid.id}
          inError={idsInError.has(grid.id)}
          actions={actions}
        >
          {grid.fields.map((field, fieldIndex) => (
            <Grid key={field.id} size={{ xs: 12, md: 12 / grid.columnCount }}>
              <CanvasField
                field={field}
                gridId={grid.id}
                gridIndex={gridIndex}
                fieldIndex={fieldIndex}
                fieldCount={grid.fields.length}
                sectionCount={grids.length}
                columnCount={grid.columnCount}
                selected={selectedId === field.id}
                inError={idsInError.has(field.id)}
                control={previewControl}
                actions={actions}
              />
            </Grid>
          ))}
        </CanvasSection>
      ))}
      <Button
        variant="outlined"
        startIcon={<Plus size={18} />}
        onClick={actions.addSection}
        sx={{ alignSelf: 'flex-start' }}
      >
        {t('formTemplates.canvas.addSection')}
      </Button>
    </Stack>
  )
}

export default EditorCanvas
