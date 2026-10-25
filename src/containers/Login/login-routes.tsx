import type { RouteObject } from 'react-router'
import LoginPage from './LoginPage'

// Outside the shell: no chrome before sign-in.
export const loginRoutes: RouteObject[] = [{ path: 'login', element: <LoginPage /> }]
