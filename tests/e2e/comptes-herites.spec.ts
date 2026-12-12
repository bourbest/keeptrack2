import { expect, test } from './fixtures'

// Fictitious seed data (server/src/testing/seed/legacy-accounts.ts): accounts as the old app left them, both with the
// seed's password hashed by the old server (`$2a$08$`). gpelletier: Gisèle Côté, formerly Pelletier (her stored full
// name and her documents' author), email null. rfortin: Réjean Fortin, no organism role, email ''. Their documents are
// on Acacie Louis's file: a note by Gisèle under her former name, a "Suivi de rencontre" and a note by Réjean.
const MOT_DE_PASSE = 'ok'
const NOUVEAU = 'nouveau-secret'
const GISELE = '6a1e00000000000000000006'
const REJEAN = '6a1e00000000000000000007'
const ACACIE_LOUIS = '6fa2af2daabb9d0fc88de661'
const NOTE_GISELE = '6a1f0000000000000000e001'
const NOTE_REJEAN = '6a1f0000000000000000e003'

test.describe('Connexion d’un compte hérité', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('se connecte avec un mot de passe haché par l’ancienne app', async ({
    page,
    pageConnexion,
    pageApplication,
  }) => {
    await pageConnexion.ouvrir()

    await pageConnexion.seConnecter('gpelletier', MOT_DE_PASSE)

    await expect(page).toHaveURL('/')
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })

  test('se connecte sans rôle dans l’organisme', async ({ page, pageConnexion, pageApplication }) => {
    await pageConnexion.ouvrir()

    await pageConnexion.seConnecter('rfortin', MOT_DE_PASSE)

    await expect(page).toHaveURL('/')
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })

  test('change son mot de passe, puis se connecte avec le nouveau seulement', async ({
    pageConnexion,
    pageApplication,
    pageMotDePasse,
    notification,
  }) => {
    await pageConnexion.ouvrir()
    await pageConnexion.seConnecter('gpelletier', MOT_DE_PASSE)
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
    await pageApplication.menuProfil.allerAuChangementDeMotDePasse()
    await pageMotDePasse.changerMotDePasse(MOT_DE_PASSE, NOUVEAU)
    await expect(notification.message).toHaveText('Modifications enregistrées')
    await pageApplication.menuProfil.seDeconnecter()

    await pageConnexion.seConnecter('gpelletier', MOT_DE_PASSE)
    await expect(pageConnexion.erreur).toHaveText("Nom d'utilisateur ou mot de passe invalide")
    await pageConnexion.seConnecter('gpelletier', NOUVEAU)

    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })
})

test.describe('Comptes hérités', () => {
  test('liste les comptes hérités, le rôle absent vide', async ({ pageComptes, pageApplication }) => {
    await pageComptes.ouvrir()

    await expect(pageApplication.titre).toHaveText('Comptes')
    await expect(pageComptes.ligne('Gisèle Côté')).toContainText('Intervenant·e')
    await expect(pageComptes.ligne('Réjean Fortin')).toBeVisible()
    await expect(pageComptes.ligne('Réjean Fortin').getByRole('cell')).toHaveText([
      '',
      'rfortin',
      'Fortin',
      'Réjean',
      '',
      '',
    ])
  })

  test('enregistre le compte renommé tel quel', async ({
    page,
    pageFormulaireCompte,
    pageApplication,
    notification,
  }) => {
    await pageFormulaireCompte.ouvrirModification(GISELE)
    await expect(pageApplication.titre).toHaveText('Modifier Gisèle Côté')

    await pageFormulaireCompte.enregistrer()

    await expect(notification.message).toHaveText('Compte enregistré')
    await expect(page).toHaveURL('/accounts')
  })

  test('refuse le compte sans rôle sur ce champ, puis l’enregistre une fois le rôle choisi', async ({
    page,
    pageComptes,
    pageFormulaireCompte,
    pageApplication,
    notification,
  }) => {
    await pageFormulaireCompte.ouvrirModification(REJEAN)
    await expect(pageApplication.titre).toHaveText('Modifier Réjean Fortin')
    await pageFormulaireCompte.enregistrer()
    await expect(pageFormulaireCompte.role).toHaveAccessibleDescription('Ce champ est requis')
    await expect(page).toHaveURL(`/accounts/${REJEAN}`)

    await pageFormulaireCompte.choisirRole('Bénévole')
    await pageFormulaireCompte.enregistrer()

    await expect(notification.message).toHaveText('Compte enregistré')
    await expect(pageComptes.ligne('Réjean Fortin')).toContainText('Bénévole')
  })
})

test.describe('Auteurs hérités', () => {
  test('affiche sur les notes le nom stocké de l’auteur, sans rôle s’il est absent', async ({
    pageDossierClient,
    pageApplication,
  }) => {
    await pageDossierClient.ouvrir(ACACIE_LOUIS)

    await expect(pageApplication.titre).toHaveText('Acacie Louis')
    await expect(pageDossierClient.notes.notes).toHaveCount(2)
    await expect(pageDossierClient.notes.note('Premier appel')).toContainText('Gisèle Pelletier (Intervenant·e)')
    await expect(pageDossierClient.notes.note('Rappel du rendez-vous')).toContainText('Réjean Fortin')
    await expect(pageDossierClient.notes.note('Rappel du rendez-vous')).not.toContainText('(')
  })

  test('affiche l’auteur stocké sur la page du document', async ({ pageDocument, pageApplication }) => {
    await pageDocument.ouvrir(NOTE_GISELE)
    await expect(pageApplication.titre).toHaveText('Note évolutive')
    await expect(pageDocument.auteur).toContainText('par Gisèle Pelletier (Intervenant·e)')

    await pageDocument.ouvrir(NOTE_REJEAN)

    await expect(pageDocument.auteur).toContainText('par Réjean Fortin')
    await expect(pageDocument.auteur).not.toContainText('(')
  })

  test('affiche l’auteur stocké dans l’onglet des documents', async ({ pageDossierClient }) => {
    await pageDossierClient.ouvrir(ACACIE_LOUIS)

    await pageDossierClient.allerAOnglet('Documents')

    await expect(pageDossierClient.documents.liste.lignes).toHaveCount(1)
    await expect(pageDossierClient.documents.liste.lignes).toContainText('Réjean Fortin')
  })
})
