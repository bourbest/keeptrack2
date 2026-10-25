import ErrorPage from '@src/components/Error/ErrorPage'
import type { JSX } from 'react'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import HomePage from './Home/HomePage'
import LoginPage from './Login/LoginPage'
import ProtectedRoute from './ProtectedRoute'

// Data mode, without loaders: TanStack Query stays the only cache. https://reactrouter.com/start/modes
const router = createBrowserRouter([
  // Outside the layout: no chrome before sign-in.
  { path: '/login', element: <LoginPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '*', element: <ErrorPage /> },
    ],
  },
])

const Router = (): JSX.Element => {
  return <RouterProvider router={router} />
}

export default Router
