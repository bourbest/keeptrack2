import RequirePermission from '@src/components/Auth/RequirePermission'
import type { RouteObject } from 'react-router'
import AccountListPage from './AccountListPage'

export const accountRoutes: RouteObject[] = [
  {
    path: 'accounts',
    element: <RequirePermission permission="accounts.manage" />,
    children: [{ index: true, element: <AccountListPage /> }],
  },
]
