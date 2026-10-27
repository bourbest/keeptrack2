import { test as base } from '@playwright/test'
import { PageApplication } from './pages/PageApplication'
import { PageConnexion } from './pages/PageConnexion'
import { PageDialogueConfirmation } from './pages/PageDialogueConfirmation'
import { PageDialogueFormulaire } from './pages/PageDialogueFormulaire'
import { PageDocument } from './pages/PageDocument'
import { PageMotDePasse } from './pages/PageMotDePasse'
import { PageNotification } from './pages/PageNotification'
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
})

export { expect } from '@playwright/test'
