import { expect, test } from './fixtures'

// The seed's fictitious accounts (server/src/testing/seed/accounts.ts), all with the same password: admin
// (Administrateur admin, signed in), saisie (Alex Gagnon), intervenant (Camille Tremblay), coordo (Dominique Bouchard),
// gpelletier (Gisèle Côté) and rfortin (Réjean Fortin) (legacy-accounts.ts), and desactive (Sam Roy, archived).
const MOT_DE_PASSE = 'ok'

test.describe('Liste des comptes', () => {
  test.beforeEach(async ({ pageComptes, pageApplication }) => {
    await pageComptes.ouvrir()
    await expect(pageApplication.titre).toHaveText('Comptes')
  })

  test('liste les comptes actifs par ordre de prénom', async ({ pageComptes }) => {
    await expect(pageComptes.liste.lignes).toHaveCount(6)
    await expect(pageComptes.liste.lignes).toContainText([
      'Administrateur',
      'Alex',
      'Camille',
      'Dominique',
      'Gisèle',
      'Réjean',
    ])
  })

  test('filtre les comptes dont le prénom nom commence par la recherche', async ({ page, pageComptes }) => {
    await pageComptes.liste.rechercher('Camille T')

    await expect(pageComptes.liste.lignes).toHaveCount(1)
    await expect(pageComptes.ligne('Camille Tremblay')).toBeVisible()
    await expect(page).toHaveURL('/accounts?search=Camille+T')
  })

  test('indique qu’aucun compte ne commence par la recherche', async ({ pageComptes }) => {
    await pageComptes.liste.rechercher('Zzz')

    await expect(pageComptes.etatVide).toHaveText('Aucun compte ne commence par « Zzz ».')
  })

  test('affiche les comptes archivés', async ({ pageComptes }) => {
    await pageComptes.liste.afficherArchives()

    await expect(pageComptes.liste.lignes).toHaveCount(1)
    await expect(pageComptes.ligne('Sam Roy')).toBeVisible()
  })

  test('empêche de cocher son propre compte', async ({ pageComptes }) => {
    await expect(pageComptes.caseCompte('Administrateur admin')).toBeDisabled()
  })

  test('archive les comptes cochés après confirmation', async ({ pageComptes, dialogueConfirmation, notification }) => {
    await pageComptes.cocher('Alex Gagnon', 'Dominique Bouchard')
    await expect(pageComptes.selection).toHaveText('2 éléments sélectionnés')

    await pageComptes.archiver()
    await expect(dialogueConfirmation.dialogue).toContainText('Archiver 2 comptes ?')
    await dialogueConfirmation.confirmer('Archiver')

    await expect(notification.message).toHaveText('2 comptes archivés')
    await expect(pageComptes.liste.lignes).toHaveCount(4)
    await expect(pageComptes.ligne('Alex Gagnon')).toBeHidden()
    await expect(pageComptes.selection).toBeHidden()
  })

  test('garde le compte si l’archivage est annulé', async ({ pageComptes, dialogueConfirmation }) => {
    await pageComptes.cocher('Alex Gagnon')
    await pageComptes.archiver()

    await dialogueConfirmation.annuler()

    await expect(dialogueConfirmation.dialogue).toBeHidden()
    await expect(pageComptes.caseCompte('Alex Gagnon')).toBeChecked()
    await expect(pageComptes.liste.lignes).toHaveCount(6)
  })

  test('restaure un compte archivé', async ({ pageComptes, notification }) => {
    await pageComptes.liste.afficherArchives()
    await pageComptes.cocher('Sam Roy')

    await pageComptes.restaurer()

    await expect(notification.message).toHaveText('1 compte récupéré')
    await expect(pageComptes.etatVide).toHaveText('Aucun compte archivé.')
    await pageComptes.liste.afficherActifs()
    await expect(pageComptes.ligne('Sam Roy')).toBeVisible()
  })

  test('ouvre le formulaire de création', async ({ page, pageComptes, pageApplication }) => {
    await pageComptes.creerCompte()

    await expect(pageApplication.titre).toHaveText('Nouveau compte')
    await expect(page).toHaveURL('/accounts/new')
  })

  test('ouvre les dossiers bloqués d’un compte', async ({
    page,
    pageComptes,
    pageApplication,
    pageDossiersBloques,
  }) => {
    await pageComptes.ouvrirDossiersBloques('Camille Tremblay')

    await expect(pageApplication.titre).toHaveText('Dossiers bloqués')
    await expect(pageDossiersBloques.compte('Camille Tremblay')).toBeVisible()
    await expect(page).toHaveURL('/accounts/6a1e00000000000000000002/blocked-files')
  })

  test('revient à la recherche en quittant un compte ouvert depuis la liste', async ({
    page,
    pageComptes,
    pageFormulaireCompte,
    pageApplication,
  }) => {
    await pageComptes.liste.rechercher('Camille')
    await expect(pageComptes.liste.lignes).toHaveCount(1)
    await pageComptes.ouvrirCompte('intervenant')
    await expect(pageApplication.titre).toHaveText('Modifier Camille Tremblay')

    await pageFormulaireCompte.annuler()

    await expect(page).toHaveURL('/accounts?search=Camille')
    await expect(pageComptes.liste.recherche).toHaveValue('Camille')
    await expect(pageComptes.liste.lignes).toHaveCount(1)
  })

  test('un compte archivé ne peut plus se connecter', async ({
    pageComptes,
    dialogueConfirmation,
    notification,
    pageApplication,
    pageConnexion,
  }) => {
    await pageComptes.cocher('Alex Gagnon')
    await pageComptes.archiver()
    await dialogueConfirmation.confirmer('Archiver')
    await expect(notification.message).toHaveText('1 compte archivé')

    await pageApplication.menuProfil.seDeconnecter()
    await pageConnexion.seConnecter('saisie', MOT_DE_PASSE)

    await expect(pageConnexion.erreur).toHaveText('Ce compte est désactivé')
  })
})

test.describe('Liste des comptes selon le compte', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test.beforeEach(async ({ pageConnexion, pageApplication }) => {
    await pageConnexion.ouvrir()
    await pageConnexion.seConnecter('intervenant', MOT_DE_PASSE)
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })

  test('cache l’entrée Comptes du menu sans le droit de gérer les comptes', async ({ pageApplication }) => {
    await pageApplication.navigation.ouvrir()

    await expect(pageApplication.navigation.lien('Participants')).toBeVisible()
    await expect(pageApplication.navigation.lien('Comptes')).toBeHidden()
  })

  test('refuse la liste sans le droit de gérer les comptes', async ({ page, pageApplication }) => {
    await page.goto('/accounts')

    await expect(pageApplication.titre).toHaveText('Accès refusé')
  })
})
