import RequirePermission from '@src/components/Auth/RequirePermission'
import type { RouteObject } from 'react-router'
import ClientListPage from './ClientListPage'
import ClientPage from './ClientPage'

// The edit page is lazy: the form engine and the rich text editor stay out of the list's chunk.
const lazyEditClientPage = async () => ({ Component: (await import('./EditClientPage')).default })

export const clientRoutes: RouteObject[] = [
  {
    path: 'clients',
    element: <RequirePermission permission="clientFiles.access" />,
    children: [
      { index: true, element: <ClientListPage /> },
      { path: 'new', lazy: lazyEditClientPage },
      { path: ':clientId', element: <ClientPage /> },
      { path: ':clientId/edit', lazy: lazyEditClientPage },
    ],
  },
]
