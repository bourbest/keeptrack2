/** The MSW mock answers the API: never in a production build, whatever `VITE_API_MOCK` says. */
export const isMockApi = import.meta.env.DEV && import.meta.env.VITE_API_MOCK === 'true'
