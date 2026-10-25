import RequirePermission from '@src/components/Auth/RequirePermission'
import type { RouteObject } from 'react-router'

// Both pull the form engine and Tiptap.
const lazyCreateDocumentPage = async () => ({ Component: (await import('./CreateDocumentPage')).default })
const lazyDocumentPage = async () => ({ Component: (await import('./DocumentPage')).default })
const lazyFillFormPage = async () => ({ Component: (await import('./FillFormPage')).default })

export const documentRoutes: RouteObject[] = [
  {
    // Created from a client file, under its guard.
    element: <RequirePermission permission="clientFiles.access" />,
    children: [{ path: 'clients/:clientId/documents/new/:formId', lazy: lazyCreateDocumentPage }],
  },
  // Not under the client files' guard: an account without them reopens the documents it wrote; the server decides.
  { path: 'documents/:documentId', lazy: lazyDocumentPage },
  // Any account, any template, as the old app: the server checks the document.
  { path: 'fill-form/:formId', lazy: lazyFillFormPage },
]
