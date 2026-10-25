import { useParams } from 'react-router'

/** A path parameter of the current route. Throws if the route does not declare it: that is a routing bug, not a state. */
export const useRouteParam = (name: string): string => {
  const value = useParams()[name]
  if (value === undefined) throw new Error(`The current route has no ":${name}" parameter.`)
  return value
}
