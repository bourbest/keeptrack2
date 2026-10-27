import { expect, test } from './fixtures'

// The mock's fictitious seed accounts (src/api/mock/seed/accounts.ts), all with the same password.
const ADMIN = '6a1e00000000000000000001' // Administrateur admin, the signed-in account: every right.
const SAISIE = '6a1e00000000000000000003' // Alex Gagnon, Bénévole, no right.
const DESACTIVE = '6a1e00000000000000000004' // Sam Roy, archived.
const INCONNU = '000000000000000000000000'

const NOUVEAU_COMPTE = {
  codeUtilisateur: 'test',
  prenom: 'Compte',
  nom: 'Test',
  role: 'Stagiaire',
  motDePasse: 'secret',
}

test.describe('Création d’un compte', () => {
  test.beforeEach(async ({ pageComptes, pageApplication }) => {
    // From the list: Cancel and the save go back to it.
    await pageComptes.ouvrir()
    await expect(pageApplication.titre).toHaveText('Comptes')
    await pageComptes.creerCompte()
    await expect(pageApplication.titre).toHaveText('Nouveau compte')
  })

  test('crée le compte et l’ajoute à la liste', async ({ page, pageFormulaireCompte, pageComptes, notification }) => {
    await pageFormulaireCompte.remplir(NOUVEAU_COMPTE)

    await pageFormulaireCompte.enregistrer()

    await expect(notification.message).toHaveText('Compte créé')
    await expect(page).toHaveURL('/accounts')
    await expect(pageComptes.ligne('Compte Test')).toContainText('Stagiaire')
  })

  test('le nouveau compte se connecte avec son mot de passe et ses droits', async ({
    pageFormulaireCompte,
    pageComptes,
    pageApplication,
    pageConnexion,
  }) => {
    await pageFormulaireCompte.remplir(NOUVEAU_COMPTE)
    await pageFormulaireCompte.cocherDroit('Dossiers clients')
    await pageFormulaireCompte.enregistrer()
    await expect(pageComptes.ligne('Compte Test')).toBeVisible()

    // Signing in again returns to the page left by the sign-out: the dashboard, open to every account.
    await pageApplication.allerALAccueil()
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
    await pageApplication.menuProfil.seDeconnecter()
    await pageConnexion.seConnecter(NOUVEAU_COMPTE.codeUtilisateur, NOUVEAU_COMPTE.motDePasse)
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
    await pageApplication.navigation.ouvrir()

    await expect(pageApplication.navigation.lien('Clients')).toBeVisible()
    await expect(pageApplication.navigation.lien('Comptes')).toBeHidden()
  })

  test('exige les champs obligatoires', async ({ page, pageFormulaireCompte }) => {
    await pageFormulaireCompte.enregistrer()

    for (const champ of [
      pageFormulaireCompte.codeUtilisateur,
      pageFormulaireCompte.role,
      pageFormulaireCompte.prenom,
      pageFormulaireCompte.nom,
      pageFormulaireCompte.motDePasse,
    ])
      await expect(champ).toHaveAccessibleDescription('Ce champ est requis')
    await expect(page).toHaveURL('/accounts/new')
  })

  test('refuse une confirmation différente du mot de passe', async ({ page, pageFormulaireCompte }) => {
    await pageFormulaireCompte.remplir({ ...NOUVEAU_COMPTE, confirmation: 'autre' })

    await pageFormulaireCompte.enregistrer()

    await expect(pageFormulaireCompte.confirmation).toHaveAccessibleDescription(
      'Les mots de passe ne correspondent pas',
    )
    await expect(page).toHaveURL('/accounts/new')
  })

  test('refuse un code utilisateur déjà utilisé', async ({ page, pageFormulaireCompte }) => {
    await pageFormulaireCompte.remplir({ ...NOUVEAU_COMPTE, codeUtilisateur: 'saisie' })

    await pageFormulaireCompte.enregistrer()

    await expect(pageFormulaireCompte.erreur).toHaveText('Ce code utilisateur est déjà utilisé')
    await expect(page).toHaveURL('/accounts/new')
  })

  test('revient à la liste si l’utilisateur annule', async ({ page, pageFormulaireCompte, pageApplication }) => {
    await pageFormulaireCompte.annuler()

    await expect(page).toHaveURL('/accounts')
    await expect(pageApplication.titre).toHaveText('Comptes')
  })
})

test.describe('Modification d’un compte', () => {
  test('affiche les valeurs du compte, code utilisateur en lecture seule', async ({
    pageFormulaireCompte,
    pageApplication,
  }) => {
    await pageFormulaireCompte.ouvrirModification(SAISIE)

    await expect(pageApplication.titre).toHaveText('Modifier Alex Gagnon')
    await expect(pageFormulaireCompte.codeUtilisateur).toHaveValue('saisie')
    await expect(pageFormulaireCompte.codeUtilisateur).not.toBeEditable()
    await expect(pageFormulaireCompte.role).toHaveText('Bénévole')
    await expect(pageFormulaireCompte.prenom).toHaveValue('Alex')
    await expect(pageFormulaireCompte.droit('Dossiers clients')).not.toBeChecked()
  })

  test('enregistre les modifications et revient à la liste', async ({
    page,
    pageComptes,
    pageFormulaireCompte,
    pageApplication,
    notification,
  }) => {
    await pageComptes.ouvrir()
    await pageComptes.ouvrirCompte('saisie')
    await expect(pageApplication.titre).toHaveText('Modifier Alex Gagnon')
    await pageFormulaireCompte.nom.fill('Test')
    await pageFormulaireCompte.choisirRole('Nutritionniste')

    await pageFormulaireCompte.enregistrer()

    await expect(notification.message).toHaveText('Compte enregistré')
    await expect(page).toHaveURL('/accounts')
    await expect(pageComptes.ligne('Alex Test')).toContainText('Nutritionniste')
  })

  test('exige la confirmation d’un nouveau mot de passe', async ({ page, pageFormulaireCompte, pageApplication }) => {
    await pageFormulaireCompte.ouvrirModification(SAISIE)
    await expect(pageApplication.titre).toHaveText('Modifier Alex Gagnon')
    await pageFormulaireCompte.motDePasse.fill('nouveau')

    await pageFormulaireCompte.enregistrer()

    await expect(pageFormulaireCompte.confirmation).toHaveAccessibleDescription('Ce champ est requis')
    await expect(page).toHaveURL(`/accounts/${SAISIE}`)
  })

  test('le compte se connecte avec son nouveau mot de passe', async ({
    pageComptes,
    pageFormulaireCompte,
    pageApplication,
    pageConnexion,
  }) => {
    await pageComptes.ouvrir()
    await pageComptes.ouvrirCompte('saisie')
    await expect(pageApplication.titre).toHaveText('Modifier Alex Gagnon')
    await pageFormulaireCompte.motDePasse.fill('nouveau')
    await pageFormulaireCompte.confirmation.fill('nouveau')
    await pageFormulaireCompte.enregistrer()
    await expect(pageApplication.titre).toHaveText('Comptes')

    // Signing in again returns to the page left by the sign-out: the dashboard, open to every account.
    await pageApplication.allerALAccueil()
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
    await pageApplication.menuProfil.seDeconnecter()
    await pageConnexion.seConnecter('saisie', 'nouveau')

    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })

  test('empêche de retirer son propre droit de gérer les comptes', async ({
    pageFormulaireCompte,
    pageApplication,
  }) => {
    await pageFormulaireCompte.ouvrirModification(ADMIN)
    await expect(pageApplication.titre).toHaveText('Modifier Administrateur admin')

    await expect(pageFormulaireCompte.droit('Comptes')).toBeChecked()
    await expect(pageFormulaireCompte.droit('Comptes')).toBeDisabled()
    await expect(pageFormulaireCompte.droit('Rapports')).toBeEnabled()
  })

  test('signale un compte archivé', async ({ pageFormulaireCompte, pageApplication }) => {
    await pageFormulaireCompte.ouvrirModification(DESACTIVE)

    await expect(pageApplication.titre).toHaveText('Modifier Sam Roy')
    await expect(pageFormulaireCompte.puceArchive).toBeVisible()
  })

  test('ouvre les dossiers bloqués du compte', async ({ page, pageFormulaireCompte, pageApplication }) => {
    await pageFormulaireCompte.ouvrirModification(SAISIE)
    await expect(pageApplication.titre).toHaveText('Modifier Alex Gagnon')

    await pageFormulaireCompte.ouvrirDossiersBloques()

    await expect(pageApplication.titre).toHaveText('Dossiers bloqués')
    await expect(page).toHaveURL(`/accounts/${SAISIE}/blocked-files`)
  })

  test('affiche une page introuvable pour un compte inexistant', async ({ pageFormulaireCompte, pageApplication }) => {
    await pageFormulaireCompte.ouvrirModification(INCONNU)

    await expect(pageApplication.titre).toHaveText('Page introuvable')
  })
})
