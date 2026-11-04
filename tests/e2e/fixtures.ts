import { readFile } from 'node:fs/promises'
import { test as base } from '@playwright/test'
import { PageApplication } from './pages/PageApplication'
import { PageBancMoteurFormulaire } from './pages/PageBancMoteurFormulaire'
import { PageClients } from './pages/PageClients'
import { PageComptes } from './pages/PageComptes'
import { PageConnexion } from './pages/PageConnexion'
import { PageDialogueConfirmation } from './pages/PageDialogueConfirmation'
import { PageDialogueFormulaire } from './pages/PageDialogueFormulaire'
import { PageDocument } from './pages/PageDocument'
import { PageDossierClient } from './pages/PageDossierClient'
import { PageDossiersBloques } from './pages/PageDossiersBloques'
import { PageEditeurModele } from './pages/PageEditeurModele'
import { PageFormulaireClient } from './pages/PageFormulaireClient'
import { PageFormulaireCompte } from './pages/PageFormulaireCompte'
import { PageFormulaireRaccourci } from './pages/PageFormulaireRaccourci'
import { PageModeles } from './pages/PageModeles'
import { PageMotDePasse } from './pages/PageMotDePasse'
import { PageNotification } from './pages/PageNotification'
import { PagePurge } from './pages/PagePurge'
import { PageRaccourcis } from './pages/PageRaccourcis'
import { PageRapports } from './pages/PageRapports'
import { PageReconnexion } from './pages/PageReconnexion'
import { PageTableauDeBord } from './pages/PageTableauDeBord'
import type { ApiServer } from './server/api-server'

interface Pages {
  pageConnexion: PageConnexion
  pageApplication: PageApplication
  dialogueConfirmation: PageDialogueConfirmation
  dialogueFormulaire: PageDialogueFormulaire
  notification: PageNotification
  dialogueReconnexion: PageReconnexion
  pageTableauDeBord: PageTableauDeBord
  pageDocument: PageDocument
  pageMotDePasse: PageMotDePasse
  pageClients: PageClients
  pageDossierClient: PageDossierClient
  pageFormulaireClient: PageFormulaireClient
  pageComptes: PageComptes
  pageFormulaireCompte: PageFormulaireCompte
  pageDossiersBloques: PageDossiersBloques
  pageModeles: PageModeles
  pageEditeurModele: PageEditeurModele
  pageRaccourcis: PageRaccourcis
  pageFormulaireRaccourci: PageFormulaireRaccourci
  pageRapports: PageRapports
  pagePurge: PagePurge
  pageBancMoteurFormulaire: PageBancMoteurFormulaire
}

/** Who answers the API: the MSW mock (playwright.config.ts) or the server (playwright.server.config.ts). */
export type ModeApi = 'mock' | 'serveur'

interface WorkerOptions {
  modeApi: ModeApi
}

interface WorkerFixtures {
  /** Server mode: this worker's server (its port, its database); null with the mock. */
  serveurApi: ApiServer | null
  /**
   * Before the worker's first test, its browser starts and loads the app once. Under every worker, the browsers'
   * simultaneous starts slowed the first tests of the run past their assertions' 5 s.
   */
  echauffement: void
  /**
   * Mock mode: the mock's database key and its seed (JSON), generated once per worker and written into each new
   * context's localStorage: the page then neither loads faker nor seeds (both weighed on every test's startup).
   */
  seedMock: [key: string, database: string] | null
}

interface TestFixtures {
  /** Every test starts from the mock's seed: the mock reseeds each new context, the server is reset here. */
  seed: void
  /**
   * Ends the session as the server would (its cookie is gone): every later call answers 401. Then load a page: its
   * calls wait for the reconnection (a call still on its way from the open page may already open the dialog).
   */
  expirerLaSession: () => Promise<void>
}

export const test = base.extend<Pages & TestFixtures, WorkerOptions & WorkerFixtures>({
  modeApi: ['mock', { option: true, scope: 'worker' }],
  serveurApi: [
    async ({ modeApi }, use, workerInfo) => {
      if (modeApi === 'mock') return use(null)
      // Loaded in server mode only: the mock's workers never load the server.
      const { startApiServer } = await import('./server/api-server')
      const server = await startApiServer(workerInfo.parallelIndex)
      await use(server)
      await server.close()
    },
    { scope: 'worker', timeout: 60_000 },
  ],
  baseURL: async ({ baseURL, serveurApi }, use) => {
    await use(serveurApi?.url ?? baseURL)
  },
  // Each worker's server has its own port: the setup's localStorage (session, language) moves to it. Its cookie has no
  // port: it reaches every worker's server, all of them signing with the same secret.
  storageState: async ({ storageState, serveurApi }, use) => {
    if (!serveurApi || typeof storageState !== 'string') return use(storageState)
    const state = JSON.parse(await readFile(storageState, 'utf8')) as { origins: { origin: string }[] }
    const origin = new URL(serveurApi.url).origin
    await use({ ...state, origins: state.origins.map((entry) => ({ ...entry, origin })) } as never)
  },
  seedMock: [
    async ({ modeApi }, use) => {
      if (modeApi === 'serveur') return use(null)
      const [{ DB_STORAGE_KEY }, { createSeed }] = await Promise.all([
        import('../../src/api/mock/db'),
        import('../../src/api/mock/seed/seed'),
      ])
      await use([DB_STORAGE_KEY, JSON.stringify(createSeed())])
    },
    { scope: 'worker' },
  ],
  echauffement: [
    async ({ browser, serveurApi }, use, workerInfo) => {
      const page = await browser.newPage({ baseURL: serveurApi?.url ?? workerInfo.project.use.baseURL })
      await page.goto('/login')
      // The login page's title, in the browser's language: this page has none of the test options.
      await page.getByRole('heading', { level: 1 }).waitFor()
      await page.close()
      await use()
    },
    { scope: 'worker', auto: true, timeout: 60_000 },
  ],
  seed: [
    async ({ serveurApi }, use) => {
      await serveurApi?.reset()
      await use()
    },
    { auto: true },
  ],
  expirerLaSession: async ({ context, page, modeApi }, use) => {
    await use(async () => {
      if (modeApi === 'mock') {
        await page.evaluate(() => localStorage.setItem('keeptrack.mock-session', JSON.stringify({ userId: null })))
        return
      }
      // Once the calls on their way are answered: one would set the cookie again (`GET /me` at startup, any call once
      // the token is due for its recheck).
      await page.waitForLoadState('networkidle')
      await context.clearCookies({ name: 'KT-Auth' })
    })
  },
  // French UI: i18next reads localStorage before the browser's language. Seeded only when absent, so a test may switch.
  context: async ({ context, seedMock }, use) => {
    await context.addInitScript(() => {
      if (!localStorage.getItem('i18nextLng')) localStorage.setItem('i18nextLng', 'fr')
    })
    if (seedMock) {
      await context.addInitScript(([key, database]) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, database)
      }, seedMock)
    }
    await use(context)
  },
  pageConnexion: async ({ page }, use) => {
    await use(new PageConnexion(page))
  },
  pageApplication: async ({ page }, use) => {
    await use(new PageApplication(page))
  },
  dialogueConfirmation: async ({ page }, use) => {
    await use(new PageDialogueConfirmation(page))
  },
  dialogueFormulaire: async ({ page }, use) => {
    await use(new PageDialogueFormulaire(page))
  },
  notification: async ({ page }, use) => {
    await use(new PageNotification(page))
  },
  dialogueReconnexion: async ({ page }, use) => {
    await use(new PageReconnexion(page))
  },
  pageTableauDeBord: async ({ page }, use) => {
    await use(new PageTableauDeBord(page))
  },
  pageDocument: async ({ page }, use) => {
    await use(new PageDocument(page))
  },
  pageMotDePasse: async ({ page }, use) => {
    await use(new PageMotDePasse(page))
  },
  pageClients: async ({ page }, use) => {
    await use(new PageClients(page))
  },
  pageDossierClient: async ({ page }, use) => {
    await use(new PageDossierClient(page))
  },
  pageFormulaireClient: async ({ page }, use) => {
    await use(new PageFormulaireClient(page))
  },
  pageComptes: async ({ page }, use) => {
    await use(new PageComptes(page))
  },
  pageFormulaireCompte: async ({ page }, use) => {
    await use(new PageFormulaireCompte(page))
  },
  pageDossiersBloques: async ({ page }, use) => {
    await use(new PageDossiersBloques(page))
  },
  pageModeles: async ({ page }, use) => {
    await use(new PageModeles(page))
  },
  pageEditeurModele: async ({ page }, use) => {
    await use(new PageEditeurModele(page))
  },
  pageRaccourcis: async ({ page }, use) => {
    await use(new PageRaccourcis(page))
  },
  pageFormulaireRaccourci: async ({ page }, use) => {
    await use(new PageFormulaireRaccourci(page))
  },
  pageRapports: async ({ page }, use) => {
    await use(new PageRapports(page))
  },
  pagePurge: async ({ page }, use) => {
    await use(new PagePurge(page))
  },
  pageBancMoteurFormulaire: async ({ page }, use) => {
    await use(new PageBancMoteurFormulaire(page))
  },
})

export { expect } from '@playwright/test'
