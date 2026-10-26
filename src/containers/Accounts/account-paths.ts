export const accountPaths = {
  list: () => '/accounts',
  create: () => '/accounts/new',
  edit: (accountId: string) => `/accounts/${accountId}`,
  blockedFiles: (accountId: string) => `/accounts/${accountId}/blocked-files`,
}
