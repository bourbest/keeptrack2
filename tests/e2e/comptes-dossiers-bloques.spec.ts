import { expect, test } from './fixtures'

// Fictitious seed (src/api/mock/seed): the intervenant account (Camille Tremblay) has three blocked files, Basile
// Vincent, Anceline Lopez and Hélène Petit; the saisie account (Alex Gagnon), none. Acanthe Royer is an archived file.
const INTERVENANT = '6a1e00000000000000000002'
const SAISIE = '6a1e00000000000000000003'
const MOT_DE_PASSE = 'ok'

test.describe('Dossiers bloqués d’un compte', () => {
  test('liste les dossiers bloqués du compte', async ({ pageDossiersBloques, pageApplication }) => {
    await pageDossiersBloques.ouvrir(INTERVENANT)

    await expect(pageApplication.titre).toHaveText('Dossiers bloqués')
    await expect(pageDossiersBloques.compte('Camille Tremblay')).toBeVisible()
    await expect(pageDossiersBloques.liste.lignes).toHaveCount(3)
    await expect(pageDossiersBloques.ligne('Anceline Lopez')).toContainText('Proche')
  })

  test('indique qu’aucun dossier n’est bloqué', async ({ pageDossiersBloques }) => {
    await pageDossiersBloques.ouvrir(SAISIE)

    await expect(pageDossiersBloques.etatVide).toBeVisible()
  })

  test('bloque un dossier choisi par recherche', async ({ pageDossiersBloques, notification }) => {
    await pageDossiersBloques.ouvrir(SAISIE)
    await expect(pageDossiersBloques.etatVide).toBeVisible()

    await pageDossiersBloques.bloquer('Berthe P', 'Berthe Perez')

    await expect(notification.message).toHaveText('Dossier bloqué')
    await expect(pageDossiersBloques.liste.lignes).toHaveCount(1)
    await expect(pageDossiersBloques.ligne('Berthe Perez')).toBeVisible()
  })

  test('bloque aussi un dossier archivé', async ({ pageDossiersBloques, notification }) => {
    await pageDossiersBloques.ouvrir(SAISIE)
    await expect(pageDossiersBloques.etatVide).toBeVisible()

    await pageDossiersBloques.bloquer('Acanthe', 'Acanthe Royer')

    await expect(notification.message).toHaveText('Dossier bloqué')
    await expect(pageDossiersBloques.ligne('Acanthe Royer')).toContainText('Archivé')
  })

  test('ne propose pas un dossier déjà bloqué', async ({ pageDossiersBloques }) => {
    await pageDossiersBloques.ouvrir(INTERVENANT)
    await expect(pageDossiersBloques.liste.lignes).toHaveCount(3)
    await pageDossiersBloques.ouvrirBlocage()

    await pageDossiersBloques.rechercherDossier('Anceline')

    await expect(pageDossiersBloques.optionDossier('Anceline Lopez')).toContainText('Déjà bloqué')
    await expect(pageDossiersBloques.optionDossier('Anceline Lopez')).toBeDisabled()
  })

  test('exige un dossier à bloquer', async ({ pageDossiersBloques, dialogueFormulaire }) => {
    await pageDossiersBloques.ouvrir(SAISIE)
    await expect(pageDossiersBloques.etatVide).toBeVisible()
    await pageDossiersBloques.ouvrirBlocage()

    await dialogueFormulaire.soumettre('Bloquer un dossier')

    await expect(pageDossiersBloques.dossierABloquer).toHaveAccessibleDescription('Ce champ est requis')
  })

  test('débloque les dossiers cochés après confirmation', async ({
    pageDossiersBloques,
    dialogueConfirmation,
    notification,
  }) => {
    await pageDossiersBloques.ouvrir(INTERVENANT)
    await pageDossiersBloques.cocher('Anceline Lopez', 'Hélène Petit')
    await expect(pageDossiersBloques.selection).toHaveText('2 éléments sélectionnés')

    await pageDossiersBloques.debloquer()
    await expect(dialogueConfirmation.dialogue).toContainText('Débloquer 2 dossiers ?')
    await dialogueConfirmation.confirmer('Débloquer')

    await expect(notification.message).toHaveText('2 dossiers débloqués')
    await expect(pageDossiersBloques.liste.lignes).toHaveCount(1)
    await expect(pageDossiersBloques.ligne('Basile Vincent')).toBeVisible()
  })

  test('garde les dossiers si le déblocage est annulé', async ({ pageDossiersBloques, dialogueConfirmation }) => {
    await pageDossiersBloques.ouvrir(INTERVENANT)
    await pageDossiersBloques.cocher('Anceline Lopez')
    await pageDossiersBloques.debloquer()

    await dialogueConfirmation.annuler()

    await expect(dialogueConfirmation.dialogue).toBeHidden()
    await expect(pageDossiersBloques.liste.lignes).toHaveCount(3)
  })

  test('revient à la liste des comptes', async ({ page, pageComptes, pageDossiersBloques, pageApplication }) => {
    await pageComptes.ouvrir()
    await pageComptes.ouvrirDossiersBloques('Camille Tremblay')
    await expect(pageApplication.titre).toHaveText('Dossiers bloqués')

    await pageDossiersBloques.retourner()

    await expect(page).toHaveURL('/accounts')
    await expect(pageApplication.titre).toHaveText('Comptes')
  })

  test('le dossier bloqué disparaît pour le compte à sa connexion', async ({
    pageDossiersBloques,
    pageApplication,
    pageConnexion,
    pageClients,
    notification,
  }) => {
    await pageDossiersBloques.ouvrir(INTERVENANT)
    await pageDossiersBloques.bloquer('Berthe P', 'Berthe Perez')
    await expect(notification.message).toHaveText('Dossier bloqué')

    // Signing in again returns to the page left by the sign-out: the dashboard, open to every account.
    await pageApplication.allerALAccueil()
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
    await pageApplication.menuProfil.seDeconnecter()
    await pageConnexion.seConnecter('intervenant', MOT_DE_PASSE)
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
    await pageApplication.navigation.allerA('Clients')
    await pageClients.liste.rechercher('Berthe P')

    await expect(pageClients.etatVide).toHaveText('Aucun dossier ne commence par « Berthe P ».')
  })
})
