import { useCallback, useState } from 'react'

export interface RowStatus {
  /** Fraction sent, from 0 to 1, while sending. */
  progress?: number
  done?: boolean
  error?: unknown
}

/** Where each row of the files dialog stands: sending, saved, or failed. Saved rows are not sent again on a retry. */
export const useRowStatuses = () => {
  const [statuses, setStatuses] = useState<Record<string, RowStatus>>({})

  const update = useCallback(
    (key: string, status: RowStatus) => setStatuses((previous) => ({ ...previous, [key]: status })),
    [],
  )

  return { statuses, update }
}
