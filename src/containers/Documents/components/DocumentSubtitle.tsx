import { Link } from '@mui/material'
import { useFormatDay } from '@src/hooks/useFormatDay'
import type { Client } from '@src/types/client'
import type { DateOnly } from '@src/types/date-only'
import { clientPaths } from '@src/containers/Clients/client-paths'

interface DocumentSubtitleProps {
  /** Unknown to an account without client files: the name is left out. */
  client: Client | undefined
  day?: DateOnly
}

/** Under the template's name: the client (a link to their file) and the document's day. */
const DocumentSubtitle = ({ client, day }: DocumentSubtitleProps) => {
  const formatDay = useFormatDay()

  return (
    <>
      {client && (
        <Link href={clientPaths.detail(client.id)}>
          {client.values.firstName} {client.values.lastName}
        </Link>
      )}
      {client && day && ' · '}
      {day && formatDay(day)}
    </>
  )
}

export default DocumentSubtitle
