import { expect, test } from './fixtures'

// The seed's fictitious accounts (server/src/testing/seed/accounts.ts), all with the same password.
const MOT_DE_PASSE = 'ok'
const NOUVEAU = 'nouveau-secret'

test.describe('Changement du mot de passe', () => {
  test.beforeEach(async ({ page, pageApplication }) => {
    await page.goto('/clients')
    await expect(pageApplication.titre).toHaveText('Participants')
    await pageApplication.menuProfil.allerAuChangementDeMotDePasse()
    await expect(pageApplication.titre).toHaveText('Modifier mon mot de passe')
  })

  test('revient à la page d’origine après le changement', async ({
    page,
    pageMotDePasse,
    pageApplication,
    notification,
  }) => {
    await pageMotDePasse.changerMotDePasse(MOT_DE_PASSE, NOUVEAU)

    await expect(notification.message).toHaveText('Modifications enregistrées')
    await expect(page).toHaveURL('/clients')
    await expect(pageApplication.titre).toHaveText('Participants')
  })

  test('remplace le mot de passe pour la connexion suivante', async ({
    page,
    pageMotDePasse,
    pageApplication,
    pageConnexion,
  }) => {
    await pageMotDePasse.changerMotDePasse(MOT_DE_PASSE, NOUVEAU)
    await expect(pageApplication.titre).toHaveText('Participants')
    await pageApplication.menuProfil.seDeconnecter()

    await pageConnexion.seConnecter('admin', NOUVEAU)

    await expect(page).toHaveURL('/')
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })

  test('refuse l’ancien mot de passe à la connexion suivante', async ({
    pageMotDePasse,
    pageApplication,
    pageConnexion,
  }) => {
    await pageMotDePasse.changerMotDePasse(MOT_DE_PASSE, NOUVEAU)
    await expect(pageApplication.titre).toHaveText('Participants')
    await pageApplication.menuProfil.seDeconnecter()

    await pageConnexion.seConnecter('admin', MOT_DE_PASSE)

    await expect(pageConnexion.erreur).toHaveText("Nom d'utilisateur ou mot de passe invalide")
  })

  test('revient à la page d’origine si l’utilisateur annule', async ({ page, pageMotDePasse, pageApplication }) => {
    await pageMotDePasse.annuler()

    await expect(page).toHaveURL('/clients')
    await expect(pageApplication.titre).toHaveText('Participants')
  })

  test('exige les trois champs', async ({ page, pageMotDePasse }) => {
    await pageMotDePasse.changerMotDePasse('', '')

    await expect(pageMotDePasse.motDePasseActuel).toHaveAccessibleDescription('Ce champ est requis')
    await expect(pageMotDePasse.nouveauMotDePasse).toHaveAccessibleDescription('Ce champ est requis')
    await expect(pageMotDePasse.confirmation).toHaveAccessibleDescription('Ce champ est requis')
    await expect(page).toHaveURL('/profile/password')
  })

  test('exige une confirmation identique au nouveau mot de passe', async ({ page, pageMotDePasse }) => {
    await pageMotDePasse.changerMotDePasse(MOT_DE_PASSE, NOUVEAU, 'autre-secret')

    await expect(pageMotDePasse.confirmation).toHaveAccessibleDescription('Les mots de passe ne correspondent pas')
    await expect(page).toHaveURL('/profile/password')
  })

  test('refuse un nouveau mot de passe de moins de 10 caractères', async ({ page, pageMotDePasse }) => {
    await pageMotDePasse.changerMotDePasse(MOT_DE_PASSE, 'court-123')

    await expect(pageMotDePasse.nouveauMotDePasse).toHaveAccessibleDescription('10 caractères minimum')
    await expect(page).toHaveURL('/profile/password')
  })

  test('signale un mot de passe actuel invalide sur son champ', async ({
    page,
    pageMotDePasse,
    dialogueReconnexion,
  }) => {
    await pageMotDePasse.changerMotDePasse('mauvais', NOUVEAU)

    await expect(pageMotDePasse.motDePasseActuel).toHaveAccessibleDescription('Mot de passe actuel invalide')
    await expect(page).toHaveURL('/profile/password')
    await expect(dialogueReconnexion.dialogue).toBeHidden()
  })
})

test.describe('Changement du mot de passe par lien direct', () => {
  test('revient au tableau de bord si l’utilisateur annule', async ({ page, pageMotDePasse, pageApplication }) => {
    await pageMotDePasse.ouvrir()

    await pageMotDePasse.annuler()

    await expect(page).toHaveURL('/')
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })
})

test.describe('Changement du mot de passe sans aucun droit', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('permet à un compte sans droit de changer son mot de passe', async ({
    pageConnexion,
    pageApplication,
    pageMotDePasse,
    notification,
  }) => {
    await pageConnexion.ouvrir()
    await pageConnexion.seConnecter('saisie', MOT_DE_PASSE)
    await pageApplication.menuProfil.allerAuChangementDeMotDePasse()

    await pageMotDePasse.changerMotDePasse(MOT_DE_PASSE, NOUVEAU)

    await expect(notification.message).toHaveText('Modifications enregistrées')
  })
})
