import RequirePermission from '@src/components/Auth/RequirePermission'
import type { RouteObject } from 'react-router'
import PurgePage from './PurgePage'

export const purgePaths = {
  purge: () => '/purge',
}

export const purgeRoutes: RouteObject[] = [
  {
    path: 'purge',
    element: <RequirePermission permission="clientFiles.purge" />,
    children: [{ index: true, element: <PurgePage /> }],
  },
]
