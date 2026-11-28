import { AUTH_FILE } from './auth-file'
import { expect, test as setup } from './fixtures'

// The seed's fictitious account (server/src/testing/seed/accounts.ts), overridable for another environment.
const nomUtilisateur = process.env.E2E_USERNAME ?? 'admin'
const motDePasse = process.env.E2E_PASSWORD ?? 'ok'

setup('se connecte et enregistre la session', async ({ page, pageConnexion, pageApplication }) => {
  await pageConnexion.ouvrir()

  await pageConnexion.seConnecter(nomUtilisateur, motDePasse)

  await expect(pageApplication.titre).toHaveText('Tableau de bord')
  await page.context().storageState({ path: AUTH_FILE })
})
