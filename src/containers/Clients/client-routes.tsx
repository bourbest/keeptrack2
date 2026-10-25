import RequirePermission from '@src/components/Auth/RequirePermission'
import type { RouteObject } from 'react-router'
import ClientListPage from './ClientListPage'

// Only the list is in the main chunk: the file, creation and edition pull the form engine, DOMPurify and Tiptap.
const lazyClientPage = async () => ({ Component: (await import('./ClientPage')).default })
const lazyCreateClientPage = async () => ({ Component: (await import('./CreateClientPage')).default })
const lazyEditClientPage = async () => ({ Component: (await import('./EditClientPage')).default })

export const clientRoutes: RouteObject[] = [
  {
    path: 'clients',
    element: <RequirePermission permission="clientFiles.access" />,
    children: [
      { index: true, element: <ClientListPage /> },
      { path: 'new', lazy: lazyCreateClientPage },
      { path: ':clientId', lazy: lazyClientPage },
      { path: ':clientId/edit', lazy: lazyEditClientPage },
    ],
  },
]
