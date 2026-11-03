import { expect, test } from './fixtures'

// The mock's fictitious seed accounts (src/api/mock/seed/accounts.ts), all with the same password.
const MOT_DE_PASSE = 'ok'

test.describe('Connexion', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('ouvre le tableau de bord après la connexion', async ({ page, pageConnexion, pageApplication }) => {
    await pageConnexion.ouvrir()

    await pageConnexion.seConnecter('admin', MOT_DE_PASSE)

    await expect(page).toHaveURL('/')
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })

  test('ramène à la page demandée avant la connexion', async ({ page, pageConnexion, pageApplication }) => {
    await page.goto('/clients')
    await expect(pageConnexion.titre).toBeVisible()

    await pageConnexion.seConnecter('admin', MOT_DE_PASSE)

    await expect(page).toHaveURL('/clients')
    await expect(pageApplication.titre).toHaveText('Clients')
  })

  test('exige le nom d’utilisateur et le mot de passe', async ({ page, pageConnexion }) => {
    await pageConnexion.ouvrir()

    await pageConnexion.seConnecter('', '')

    await expect(pageConnexion.nomUtilisateur).toHaveAccessibleDescription('Ce champ est requis')
    await expect(pageConnexion.motDePasse).toHaveAccessibleDescription('Ce champ est requis')
    await expect(page).toHaveURL('/login')
  })

  test('refuse un mot de passe invalide', async ({ page, pageConnexion }) => {
    await pageConnexion.ouvrir()

    await pageConnexion.seConnecter('admin', 'mauvais')

    await expect(pageConnexion.erreur).toHaveText("Nom d'utilisateur ou mot de passe invalide")
    await expect(page).toHaveURL('/login')
  })

  test('refuse un compte désactivé', async ({ page, pageConnexion }) => {
    await pageConnexion.ouvrir()

    await pageConnexion.seConnecter('desactive', MOT_DE_PASSE)

    await expect(pageConnexion.erreur).toHaveText('Ce compte est désactivé')
    await expect(page).toHaveURL('/login')
  })
})

test.describe('Connexion avec une session', () => {
  test('renvoie au tableau de bord un utilisateur déjà connecté', async ({ page, pageConnexion, pageApplication }) => {
    await pageConnexion.ouvrir()

    await expect(page).toHaveURL('/')
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })

  test('se déconnecte et revient à la connexion', async ({ page, pageApplication, pageConnexion }) => {
    await pageApplication.ouvrir()

    await pageApplication.menuProfil.seDeconnecter()

    await expect(page).toHaveURL('/login')
    await expect(pageConnexion.titre).toBeVisible()
  })

  test('ne rouvre plus l’application après la déconnexion', async ({ page, pageApplication, pageConnexion }) => {
    await pageApplication.ouvrir()
    await pageApplication.menuProfil.seDeconnecter()
    await expect(pageConnexion.titre).toBeVisible()

    await pageApplication.ouvrir()

    await expect(page).toHaveURL('/login')
    await expect(pageConnexion.titre).toBeVisible()
  })

  test('ouvre le tableau de bord à la connexion suivant une déconnexion', async ({
    page,
    pageApplication,
    pageConnexion,
  }) => {
    await page.goto('/clients')
    await expect(pageApplication.titre).toHaveText('Clients')
    await pageApplication.menuProfil.seDeconnecter()
    await expect(pageConnexion.titre).toBeVisible()

    await pageConnexion.seConnecter('saisie', MOT_DE_PASSE)

    await expect(page).toHaveURL('/')
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })
})

test.describe('Session au démarrage', () => {
  test('met à jour les droits gardés depuis la connexion', async ({ page, pageApplication }) => {
    // The stored user has lost its permissions; the server still grants them all to admin.
    await page.addInitScript(() => {
      const session = JSON.parse(localStorage.getItem('keeptrack.session') ?? '{}') as Record<string, unknown>
      localStorage.setItem('keeptrack.session', JSON.stringify({ ...session, permissions: [] }))
    })

    await pageApplication.ouvrir()
    await pageApplication.navigation.ouvrir()

    await expect(pageApplication.navigation.lien('Comptes')).toBeVisible()
  })

  test('demande le mot de passe si la session a expiré entre-temps', async ({
    page,
    pageApplication,
    dialogueReconnexion,
  }) => {
    await page.addInitScript(() => localStorage.setItem('keeptrack.mock-session', JSON.stringify({ userId: null })))

    await pageApplication.ouvrir()
    await dialogueReconnexion.seReconnecter(MOT_DE_PASSE)

    await expect(dialogueReconnexion.dialogue).toBeHidden()
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })
})

test.describe('Expiration de la session', () => {
  test.beforeEach(async ({ pageApplication }) => {
    await pageApplication.ouvrir()
    await pageApplication.menuProfil.simulerExpirationDeSession()
  })

  test('demande le mot de passe de l’utilisateur connecté', async ({ dialogueReconnexion }) => {
    await expect(dialogueReconnexion.message).toHaveText(
      'Votre session a expiré. Entrez le mot de passe de Administrateur admin pour continuer là où vous étiez.',
    )
  })

  test('reprend les appels en attente après la reconnexion', async ({ dialogueReconnexion, notification }) => {
    await dialogueReconnexion.seReconnecter(MOT_DE_PASSE)

    await expect(dialogueReconnexion.dialogue).toBeHidden()
    await expect(notification.message).toHaveText('Session valide')
  })

  test('garde le dialogue ouvert si le mot de passe est invalide', async ({ dialogueReconnexion }) => {
    await dialogueReconnexion.seReconnecter('mauvais')

    await expect(dialogueReconnexion.erreur).toHaveText("Nom d'utilisateur ou mot de passe invalide")
    await expect(dialogueReconnexion.dialogue).toBeVisible()
  })

  test('renvoie à la connexion si l’utilisateur annule', async ({ page, dialogueReconnexion, pageConnexion }) => {
    await dialogueReconnexion.annuler()

    await expect(page).toHaveURL('/login')
    await expect(pageConnexion.titre).toBeVisible()
  })

  test('renvoie à la connexion si quelqu’un d’autre se déconnecte', async ({
    page,
    dialogueReconnexion,
    pageConnexion,
  }) => {
    await dialogueReconnexion.seDeconnecter()

    await expect(page).toHaveURL('/login')
    await expect(pageConnexion.titre).toBeVisible()
  })
})
