import RequirePermission from '@src/components/Auth/RequirePermission'
import type { RouteObject } from 'react-router'
import ClientListPage from './ClientListPage'
import ClientTabRedirect from './components/ClientTabRedirect'

// Only the list is in the main chunk: the file, its tabs, creation and edition pull the form engine, DOMPurify and
// Tiptap.
const lazyClientPage = async () => ({ Component: (await import('./ClientPage')).default })
const lazyCreateClientPage = async () => ({ Component: (await import('./CreateClientPage')).default })
const lazyEditClientPage = async () => ({ Component: (await import('./EditClientPage')).default })
const lazyNotesTab = async () => ({ Component: (await import('./ClientNotesTab')).default })
const lazyDocumentsTab = async () => ({ Component: (await import('./ClientDocumentsTab')).default })
const lazyFilesTab = async () => ({ Component: (await import('./ClientFilesTab')).default })
const lazyClientPrintPage = async () => ({ Component: (await import('./ClientPrintPage')).default })

export const clientRoutes: RouteObject[] = [
  {
    path: 'clients',
    element: <RequirePermission permission="clientFiles.access" />,
    children: [
      { index: true, element: <ClientListPage /> },
      { path: 'new', lazy: lazyCreateClientPage },
      {
        // The summary, with the content tabs below it.
        path: ':clientId',
        lazy: lazyClientPage,
        children: [
          { index: true, element: <ClientTabRedirect /> },
          {
            element: <RequirePermission permission="clientFiles.readContent" />,
            children: [
              { path: 'notes', lazy: lazyNotesTab },
              { path: 'documents', lazy: lazyDocumentsTab },
              { path: 'files', lazy: lazyFilesTab },
            ],
          },
        ],
      },
      { path: ':clientId/edit', lazy: lazyEditClientPage },
      {
        // A sibling of the file, not a child: no summary nor tabs around it.
        element: <RequirePermission permission="clientFiles.readContent" />,
        children: [{ path: ':clientId/print', lazy: lazyClientPrintPage }],
      },
    ],
  },
]
