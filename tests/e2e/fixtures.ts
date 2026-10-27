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

export const test = base.extend<Pages>({
  // French UI: i18next reads localStorage before the browser's language. Seeded only when absent, so a test may switch.
  context: async ({ context }, use) => {
    await context.addInitScript(() => {
      if (!localStorage.getItem('i18nextLng')) localStorage.setItem('i18nextLng', 'fr')
    })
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
