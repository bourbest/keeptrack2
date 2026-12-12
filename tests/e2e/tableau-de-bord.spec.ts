import { expect, test } from './fixtures'

// The seed's fictitious accounts (server/src/testing/seed/accounts.ts), all with the same password.
const MOT_DE_PASSE = 'ok'

test.describe('Tableau de bord', () => {
  test.beforeEach(async ({ pageTableauDeBord }) => {
    await pageTableauDeBord.ouvrir()
  })

  test('liste les dossiers suivis par ordre de prénom', async ({ pageTableauDeBord }) => {
    await expect(pageTableauDeBord.listeDossiersSuivis.lignes).toContainText([
      'Achille',
      'Alexanne',
      'Angilberte',
      'Arnould',
      'Berthe',
      'Henriette',
      'Irina',
      'Joanny',
      'Maurice',
      'Morgane',
      'Pulchérie',
      'Reybaud',
      'Timothée',
    ])
  })

  test('résume les changements non lus de chaque dossier suivi', async ({ pageTableauDeBord }) => {
    await expect(pageTableauDeBord.notifications('Berthe')).toHaveText([
      '1 note évolutive modifiée',
      '1 nouveau document',
      '1 nouveau fichier',
    ])
  })

  test('ouvre un dossier suivi depuis son nom', async ({ page, pageTableauDeBord, pageApplication }) => {
    await pageTableauDeBord.ouvrirDossier('Perez')

    await expect(page).toHaveURL('/clients/7f3a4ac6c6aebcddaf8b2ca0/notes')
    await expect(pageApplication.titre).toContainText('Perez')
  })

  test('ouvre l’onglet concerné par un changement non lu', async ({ page, pageTableauDeBord }) => {
    await pageTableauDeBord.ouvrirNotification('Pulchérie', '2 nouveaux fichiers')

    await expect(page).toHaveURL('/clients/0fe4aea2ef9b0b45b5db438e/files')
  })

  test('liste les brouillons de l’utilisateur, le plus ancien en premier', async ({ pageTableauDeBord }) => {
    await expect(pageTableauDeBord.listeDocumentsACompleter.lignes).toContainText([
      'Henriette Breton',
      'Angélique Robert',
      'Morgane Leroy',
      'Lionel Baron',
      'Lionel Baron',
      'Reybaud Moreau',
      'Venceslas Leroy',
      'Séraphin Perrot',
      'Maurice Aubert',
      'Moïse Richard',
      'Francia Bonnet',
      'Arsinoé Dupuy',
    ])
  })

  test('revient au tableau de bord quand on annule un brouillon ouvert depuis la liste', async ({
    page,
    pageTableauDeBord,
    pageDocument,
    pageApplication,
  }) => {
    await pageTableauDeBord.ouvrirBrouillon('Angélique Robert')
    await expect(pageApplication.titre).toHaveText('Note évolutive')

    await pageDocument.annuler()

    await expect(page).toHaveURL('/')
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })

  test('retire de la liste un brouillon complété', async ({ pageTableauDeBord, pageDocument, pageApplication }) => {
    await pageTableauDeBord.ouvrirBrouillon('Angélique Robert')
    await expect(pageApplication.titre).toHaveText('Note évolutive')

    await pageDocument.choisirStatut('Complété')
    await pageDocument.enregistrer()

    await expect(pageTableauDeBord.listeDocumentsACompleter.lignes).toHaveCount(11)
    await expect(pageTableauDeBord.listeDocumentsACompleter.ligne('Angélique Robert')).toBeHidden()
  })
})

test.describe('Tableau de bord selon le compte', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('masque les dossiers suivis sans le droit de lire le contenu des dossiers', async ({
    pageConnexion,
    pageTableauDeBord,
  }) => {
    await pageConnexion.ouvrir()

    await pageConnexion.seConnecter('saisie', MOT_DE_PASSE)

    await expect(pageTableauDeBord.listeDocumentsACompleter.lignes).toHaveCount(10)
    await expect(pageTableauDeBord.dossiersSuivis).toBeHidden()
  })

  test('indique qu’aucun document n’est à compléter', async ({ pageConnexion, pageTableauDeBord }) => {
    await pageConnexion.ouvrir()

    await pageConnexion.seConnecter('coordo', MOT_DE_PASSE)

    await expect(pageTableauDeBord.aucunDocumentACompleter).toBeVisible()
  })
})
