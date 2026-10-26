export const clientPaths = {
  list: () => '/clients',
  create: () => '/clients/new',
  /** Redirects to the notes tab when the user may read the file's content. */
  detail: (clientId: string) => `/clients/${clientId}`,
  edit: (clientId: string) => `/clients/${clientId}/edit`,
  notes: (clientId: string) => `/clients/${clientId}/notes`,
  documents: (clientId: string) => `/clients/${clientId}/documents`,
  files: (clientId: string) => `/clients/${clientId}/files`,
  /** The whole file, for printing. */
  print: (clientId: string) => `/clients/${clientId}/print`,
}
