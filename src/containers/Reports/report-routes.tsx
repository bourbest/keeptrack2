import RequirePermission from '@src/components/Auth/RequirePermission'
import type { RouteObject } from 'react-router'

const lazyReportsPage = async () => ({ Component: (await import('./ReportsPage')).default })

export const reportRoutes: RouteObject[] = [
  {
    path: 'reports',
    element: <RequirePermission permission="reports.generate" />,
    children: [{ index: true, lazy: lazyReportsPage }],
  },
]
