import RequirePermission from '@src/components/Auth/RequirePermission'
import type { RouteObject } from 'react-router'
import CreateFormShortcutPage from './CreateFormShortcutPage'
import EditFormShortcutPage from './EditFormShortcutPage'
import FormShortcutListPage from './FormShortcutListPage'

export const formShortcutRoutes: RouteObject[] = [
  {
    path: 'form-shortcuts',
    element: <RequirePermission permission="formTemplates.manage" />,
    children: [
      { index: true, element: <FormShortcutListPage /> },
      { path: 'new', element: <CreateFormShortcutPage /> },
      { path: ':formShortcutId', element: <EditFormShortcutPage /> },
    ],
  },
]
