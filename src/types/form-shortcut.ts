import type { Labels, Passthrough } from './common'

/** A link in the navigation to fill a template quickly, outside a client file. */
export interface FormShortcut {
  id: string
  formTemplateId: string
  labels: Labels
  /** Dead in the old app (always false: no archive route, filter or screen); kept as received. */
  isArchived: boolean
  createdOn: Date
  modifiedOn: Date
  passthrough?: Passthrough
}
