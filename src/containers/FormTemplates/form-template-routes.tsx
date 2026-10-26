import RequirePermission from '@src/components/Auth/RequirePermission'
import type { RouteObject } from 'react-router'
import FormTemplateListPage from './FormTemplateListPage'

// The editor pulls the form engine, Tiptap and drag and drop.
const lazyCreateFormTemplatePage = async () => ({ Component: (await import('./CreateFormTemplatePage')).default })
const lazyEditFormTemplatePage = async () => ({ Component: (await import('./EditFormTemplatePage')).default })

export const formTemplateRoutes: RouteObject[] = [
  {
    path: 'form-templates',
    element: <RequirePermission permission="formTemplates.manage" />,
    children: [
      { index: true, element: <FormTemplateListPage /> },
      { path: 'new', lazy: lazyCreateFormTemplatePage },
      { path: ':formTemplateId', lazy: lazyEditFormTemplatePage },
    ],
  },
]
