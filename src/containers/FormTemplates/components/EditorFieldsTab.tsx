import { Grid } from '@mui/material'
import type { TemplateFormValues } from '@src/form-engine/template-schema'
import { useForm, useWatch } from 'react-hook-form'
import { nodeIdsInError } from '../template-editor-schema'
import { useCanvasDropMonitor } from './canvas-dnd'
import EditorCanvas from './EditorCanvas'
import { useCanvasActions } from './EditorFieldsTab-hooks'
import EditorPalette from './EditorPalette'
import NodeAttributes from './NodeAttributes'
import { useGridsValidation, type EditorForm, type useEditorSelection } from './FormTemplateEditor-hooks'

interface EditorFieldsTabProps {
  form: EditorForm
  selection: ReturnType<typeof useEditorSelection>
}

/** Each pane scrolls on its own from `md`, where the three sit side by side; stacked below. */
const PANE = {
  height: { md: 'calc(100vh - 240px)' },
  minHeight: { md: 420 },
  overflowY: { md: 'auto' },
} as const

/** Palette | canvas | attributes of the selected section or field. */
const EditorFieldsTab = ({ form, selection }: EditorFieldsTabProps) => {
  useGridsValidation(form)
  const grids = useWatch({ control: form.control, name: 'grids' })
  const idsInError = nodeIdsInError(form.formState.errors, grids)
  const actions = useCanvasActions(form, selection)
  useCanvasDropMonitor(actions.drop)
  // The engine's controls, inert in the canvas, need a form of their own.
  const { control: previewControl } = useForm<TemplateFormValues>({ defaultValues: { values: {} } })

  return (
    <Grid container spacing={2}>
      <Grid size={{ xs: 12, md: 3, lg: 2 }} sx={PANE}>
        <EditorPalette onAdd={actions.addField} />
      </Grid>
      <Grid size={{ xs: 12, md: 6, lg: 7 }}>
        <EditorCanvas
          grids={grids}
          selectedId={selection.selectedId}
          idsInError={idsInError}
          reveal={selection.reveal}
          previewControl={previewControl}
          actions={actions}
          sx={{ ...PANE, p: 1 }}
        />
      </Grid>
      <Grid size={{ xs: 12, md: 3 }} sx={PANE}>
        <NodeAttributes form={form} grids={grids} selectedId={selection.selectedId} />
      </Grid>
    </Grid>
  )
}

export default EditorFieldsTab
