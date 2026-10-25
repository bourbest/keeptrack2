export const clientPaths = {
  list: () => '/clients',
  create: () => '/clients/new',
  detail: (clientId: string) => `/clients/${clientId}`,
  edit: (clientId: string) => `/clients/${clientId}/edit`,
}
