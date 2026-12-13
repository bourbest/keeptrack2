import { expect, test } from './fixtures'

test.describe('Navigation', () => {
  test("ouvre le tableau de bord à l'arrivée d'un utilisateur connecté", async ({ pageApplication }) => {
    await pageApplication.ouvrir()

    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })

  test('ouvre la page choisie dans le menu et la marque comme courante', async ({ page, pageApplication }) => {
    await pageApplication.ouvrir()

    await pageApplication.navigation.allerA('Participants')

    await expect(page).toHaveURL('/clients')
    await expect(pageApplication.titre).toHaveText('Participants')
    await pageApplication.navigation.ouvrir()
    await expect(pageApplication.navigation.lien('Participants')).toHaveAttribute('aria-current', 'page')
  })

  test("ouvre le tableau de bord, les participants et la saisie rapide d'un clic dans la barre", async ({
    page,
    pageApplication,
  }) => {
    await pageApplication.ouvrir()
    const barre = pageApplication.navigation.barre

    await expect(barre.getByRole('link')).toHaveText([
      'Tableau de bord',
      'Participants',
      'Inscription',
      'Rencontre',
      'Note rapide',
    ])
    await barre.getByRole('link', { name: 'Participants' }).click()

    await expect(page).toHaveURL('/clients')
    await expect(barre.getByRole('link', { name: 'Participants' })).toHaveAttribute('aria-current', 'page')
    await barre.getByRole('link', { name: 'Note rapide' }).click()
    await expect(page).toHaveURL(/\/fill-form\//)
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
