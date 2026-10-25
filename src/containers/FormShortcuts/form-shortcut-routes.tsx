import RequirePermission from '@src/components/Auth/RequirePermission'
import type { RouteObject } from 'react-router'
import FormShortcutListPage from './FormShortcutListPage'

export const formShortcutPaths = {
  list: () => '/form-shortcuts',
}

export const formShortcutRoutes: RouteObject[] = [
  {
    path: 'form-shortcuts',
    element: <RequirePermission permission="formTemplates.manage" />,
    children: [{ index: true, element: <FormShortcutListPage /> }],
  },
]
