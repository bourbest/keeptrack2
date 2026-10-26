import type { RouteObject } from 'react-router'

const lazyChangePasswordPage = async () => ({ Component: (await import('./ChangePasswordPage')).default })

// Every signed-in account: no permission guard.
export const profileRoutes: RouteObject[] = [{ path: 'profile/password', lazy: lazyChangePasswordPage }]
