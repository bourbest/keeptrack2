import type { RouteObject } from 'react-router'

/** Dev builds only: `Router.tsx` adds these behind an inline `import.meta.env.DEV`, so the build drops the page. */
export const devFormEngineRoutes: RouteObject[] = [
  {
    path: 'dev/form-engine',
    lazy: async () => ({ Component: (await import('./FormEngineBenchPage')).default }),
  },
]
