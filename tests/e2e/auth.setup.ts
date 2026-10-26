import { AUTH_FILE } from './auth-file'
import { expect, test as setup } from './fixtures'

// The mock's fictitious seed account (src/api/mock/seed/accounts.ts), overridable for another environment.
const nomUtilisateur = process.env.E2E_USERNAME ?? 'admin'
const motDePasse = process.env.E2E_PASSWORD ?? 'ok'

setup('se connecte et enregistre la session', async ({ page, pageConnexion, pageApplication }) => {
  await pageConnexion.ouvrir()

  await pageConnexion.seConnecter(nomUtilisateur, motDePasse)

  await expect(pageApplication.titre).toHaveText('Tableau de bord')
  // The mock database stays out: each test's context starts from the seed.
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) if (key.startsWith('keeptrack.mock-db')) localStorage.removeItem(key)
  })
  await page.context().storageState({ path: AUTH_FILE })
})
