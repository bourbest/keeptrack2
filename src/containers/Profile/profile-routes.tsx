import type { RouteObject } from 'react-router'
import ChangePasswordPage from './ChangePasswordPage'

export const profilePaths = {
  password: () => '/profile/password',
}

export const profileRoutes: RouteObject[] = [{ path: 'profile/password', element: <ChangePasswordPage /> }]
