import RequirePermission from '@src/components/Auth/RequirePermission'
import type { RouteObject } from 'react-router'
import FormTemplateListPage from './FormTemplateListPage'

export const formTemplateRoutes: RouteObject[] = [
  {
    path: 'form-templates',
    element: <RequirePermission permission="formTemplates.manage" />,
    children: [{ index: true, element: <FormTemplateListPage /> }],
  },
]
