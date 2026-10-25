import RequirePermission from '@src/components/Auth/RequirePermission'
import type { RouteObject } from 'react-router'
import ReportsPage from './ReportsPage'

export const reportPaths = {
  generate: () => '/reports',
}

export const reportRoutes: RouteObject[] = [
  {
    path: 'reports',
    element: <RequirePermission permission="reports.generate" />,
    children: [{ index: true, element: <ReportsPage /> }],
  },
]
