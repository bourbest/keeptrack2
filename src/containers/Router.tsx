import ProtectedRoute from '@src/components/Auth/ProtectedRoute'
import ErrorPage from '@src/components/Error/ErrorPage'
import RouteErrorPage from '@src/components/Error/RouteErrorPage'
import type { JSX } from 'react'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { accountRoutes } from './Accounts/account-routes'
import { clientRoutes } from './Clients/client-routes'
import { dashboardRoutes } from './Dashboard/dashboard-routes'
import { documentRoutes } from './Documents/document-routes'
import { devFormEngineRoutes } from './DevFormEngine/dev-form-engine-routes'
import { formShortcutRoutes } from './FormShortcuts/form-shortcut-routes'
import { formTemplateRoutes } from './FormTemplates/form-template-routes'
import { loginRoutes } from './Login/login-routes'
import { profileRoutes } from './Profile/profile-routes'
import { purgeRoutes } from './Purge/purge-routes'
import { reportRoutes } from './Reports/report-routes'

// Data mode, without loaders: TanStack Query stays the only cache. https://reactrouter.com/start/modes
const router = createBrowserRouter([
  ...loginRoutes,
  {
    element: <ProtectedRoute />,
    children: [
      {
        // Inside the shell: an error replaces the page, not the chrome.
        errorElement: <RouteErrorPage />,
        children: [
          ...dashboardRoutes,
          ...profileRoutes,
          ...clientRoutes,
          ...documentRoutes,
          ...reportRoutes,
          ...formTemplateRoutes,
          ...formShortcutRoutes,
          ...accountRoutes,
          ...purgeRoutes,
          // Inline `DEV`: the build folds it and drops the dev pages.
          ...(import.meta.env.DEV ? devFormEngineRoutes : []),
          { path: '*', element: <ErrorPage /> },
        ],
      },
    ],
  },
])

const Router = (): JSX.Element => {
  return <RouterProvider router={router} />
}

export default Router
