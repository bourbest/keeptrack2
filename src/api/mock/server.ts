import { loadDb } from './db'
import { accountHandlers } from './handlers/account-handlers'
import { authHandlers } from './handlers/auth-handlers'
import { clientHandlers } from './handlers/client-handlers'
import { documentHandlers } from './handlers/document-handlers'
import { fileHandlers } from './handlers/file-handlers'
import { formTemplateHandlers } from './handlers/form-template-handlers'

/** Starts the mock server: the old Express API, answered in the browser by MSW (dev builds only, see main.tsx). */
export const startMockServer = async () => {
  const { network } = await import('virtual:msw')
  network.configure({
    handlers: [
      ...authHandlers,
      ...clientHandlers,
      ...documentHandlers,
      ...fileHandlers,
      ...formTemplateHandlers,
      ...accountHandlers,
    ],
    // Vite's modules and assets go to the dev server.
    onUnhandledFrame: 'bypass',
  })
  await loadDb()
  await network.enable()
}
