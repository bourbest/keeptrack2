import { expect, test } from './fixtures'

test.describe('Navigation', () => {
  test("ouvre le tableau de bord à l'arrivée d'un utilisateur connecté", async ({ pageApplication }) => {
    await pageApplication.ouvrir()

    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })

  test('ouvre la page choisie dans le menu et la marque comme courante', async ({ page, pageApplication }) => {
    await pageApplication.ouvrir()

    await pageApplication.navigation.allerA('Clients')

    await expect(page).toHaveURL('/clients')
    await expect(pageApplication.titre).toHaveText('Clients')
    await pageApplication.navigation.ouvrir()
    await expect(pageApplication.navigation.lien('Clients')).toHaveAttribute('aria-current', 'page')
  })
})

test.describe('Navigation sans session', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('renvoie à la connexion', async ({ page, pageApplication, pageConnexion }) => {
    await pageApplication.ouvrir()

    await expect(page).toHaveURL('/login')
    await expect(pageConnexion.titre).toBeVisible()
  })
})
