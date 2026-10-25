import type { RouteObject } from 'react-router'
import DashboardPage from './DashboardPage'

export const dashboardPaths = {
  home: () => '/',
}

export const dashboardRoutes: RouteObject[] = [{ index: true, element: <DashboardPage /> }]
