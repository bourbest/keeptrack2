import RequirePermission from '@src/components/Auth/RequirePermission'
import type { RouteObject } from 'react-router'
import AccountListPage from './AccountListPage'

export const accountPaths = {
  list: () => '/accounts',
}

export const accountRoutes: RouteObject[] = [
  {
    path: 'accounts',
    element: <RequirePermission permission="accounts.manage" />,
    children: [{ index: true, element: <AccountListPage /> }],
  },
]
