import { useQueryErrorResetBoundary } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useRouteError } from 'react-router'
import ErrorPage from './ErrorPage'

/**
 * `errorElement` of the pages inside the shell: a page's render error, or a page query's 403 / 404 thrown by
 * `throwOnError: isPageError`, shown in place. The router resets it on the next navigation.
 */
const RouteErrorPage = () => {
  const error = useRouteError()
  const { reset } = useQueryErrorResetBoundary()

  // Without it, a query that threw keeps its error in the cache and throws again when its page is reopened.
  useEffect(() => reset(), [reset])

  return <ErrorPage error={error} />
}

export default RouteErrorPage
