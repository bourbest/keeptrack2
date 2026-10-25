import RequirePermission from '@src/components/Auth/RequirePermission'
import type { RouteObject } from 'react-router'
import ClientListPage from './ClientListPage'
import ClientPage from './ClientPage'

// Creation and edition are lazy: the form engine's inputs and the rich text editor stay out of the list's chunk.
const lazyCreateClientPage = async () => ({ Component: (await import('./CreateClientPage')).default })
const lazyEditClientPage = async () => ({ Component: (await import('./EditClientPage')).default })

export const clientRoutes: RouteObject[] = [
  {
    path: 'clients',
    element: <RequirePermission permission="clientFiles.access" />,
    children: [
      { index: true, element: <ClientListPage /> },
      { path: 'new', lazy: lazyCreateClientPage },
      { path: ':clientId', element: <ClientPage /> },
      { path: ':clientId/edit', lazy: lazyEditClientPage },
    ],
  },
]
