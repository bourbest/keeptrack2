import type { JSX } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import ExampleEditPage from './Examples/ExampleEditPage'
import ExampleListPage from './Examples/ExampleListPage'
import LoginPage from './Login/LoginPage'
import ProtectedRoute from './ProtectedRoute'

// https://reactrouter.com/6.30.1/routers/picking-a-router
const router = createBrowserRouter([
  // Outside the layout: no chrome before sign-in.
  { path: '/login', element: <LoginPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      { path: '/', element: <Navigate to="/examples" replace /> },
      { path: '/examples', element: <ExampleListPage /> },
      { path: '/examples/:id', element: <ExampleEditPage /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

const Router = (): JSX.Element => {
  return <RouterProvider router={router} />
}

export default Router
