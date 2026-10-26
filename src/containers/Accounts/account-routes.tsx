import RequirePermission from '@src/components/Auth/RequirePermission'
import type { RouteObject } from 'react-router'
import AccountListPage from './AccountListPage'

// Administration pages, seldom opened: out of the main bundle.
const lazyAccountCreatePage = async () => ({ Component: (await import('./AccountCreatePage')).default })
const lazyAccountEditPage = async () => ({ Component: (await import('./AccountEditPage')).default })
const lazyAccountBlockedFilesPage = async () => ({ Component: (await import('./AccountBlockedFilesPage')).default })

export const accountRoutes: RouteObject[] = [
  {
    path: 'accounts',
    element: <RequirePermission permission="accounts.manage" />,
    children: [
      { index: true, element: <AccountListPage /> },
      { path: 'new', lazy: lazyAccountCreatePage },
      { path: ':accountId', lazy: lazyAccountEditPage },
      { path: ':accountId/blocked-files', lazy: lazyAccountBlockedFilesPage },
    ],
  },
]
