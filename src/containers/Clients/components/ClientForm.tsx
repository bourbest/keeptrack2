import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import { Skeleton } from '@mui/material'
import { useSaveClient } from '@src/api/client-api'
import { useGetFormTemplate } from '@src/api/form-template-api'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import TemplateForm from '@src/form-engine/TemplateForm'
import type { TemplateFormValues } from '@src/form-engine/template-schema'
import type { FromState } from '@src/hooks/useBackPath'
import type { Client } from '@src/types/client'
import { useNavigate } from 'react-router'
import { clientFieldSchemas } from '../client-field-schemas'
import { clientPaths } from '../client-paths'

interface ClientFormProps {
  /** Omitted to create one. */
  client?: Client
  /** Where Cancel goes. */
  cancelPath: string
  /** The `from` the page received: the client file opened after the save goes back there. */
  fromState: FromState | undefined
}

/** The client template rendered by the form engine; a save opens the client file in place of the form. */
const ClientForm = ({ client, cancelPath, fromState }: ClientFormProps) => {
  const navigate = useNavigate()
  const { data: template, isPending, error, refetch } = useGetFormTemplate(CLIENT_FORM_ID)
  const { mutateAsync: saveClient } = useSaveClient()

  if (error) return <ErrorAlert error={error} withTitle onRetry={() => void refetch()} />
  if (isPending) return <Skeleton variant="rounded" height={480} />

  return (
    <TemplateForm
      template={template}
      values={client?.values}
      fieldSchemas={clientFieldSchemas}
      confirmLeave
      stickyActions
      onCancel={() => void navigate(cancelPath, { state: fromState })}
      onSubmit={async (data: TemplateFormValues) => {
        const values = data.values as Client['values']
        const saved = await saveClient(
          client ? { ...client, values } : { isArchived: false, acceptPublipostageModifiedOn: null, values },
        )
        await navigate(clientPaths.detail(saved.id), { replace: true, state: fromState })
      }}
    />
  )
}

export default ClientForm
