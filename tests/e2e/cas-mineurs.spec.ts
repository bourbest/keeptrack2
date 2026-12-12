import { expect, test } from './fixtures'

// Fictitious seed data (server/src/testing/seed/minor-cases.ts): Alexanne Cousin's file, followed by admin through a
// subscription whose fromDate precedes its creation, holds 45 evolution notes and 15 "Suivi de rencontre" (one of them
// notified twice to admin, the same notification) and an archived draft by admin; admin is also notified of a new note
// and a new link that do not exist. The shortcut "Note rapide" opens the evolution note's quick entry.
const COUSIN = '6a1f0000000000000000f001'

test.describe('Cas mineurs : notifications', () => {
  test.beforeEach(async ({ pageTableauDeBord }) => {
    await pageTableauDeBord.ouvrir()
  })

  test('compte une fois les notifications en double, et celles d’une cible disparue jusqu’à l’ouverture du dossier', async ({
    pageTableauDeBord,
  }) => {
    await expect(pageTableauDeBord.notifications('Alexanne')).toHaveText([
      '1 nouvelle note évolutive',
      '1 nouveau document',
      '1 nouveau dossier lié',
    ])
  })

  test('retire les notifications d’une note et d’un lien disparus à l’ouverture du dossier', async ({
    pageTableauDeBord,
    pageDossierClient,
    pageApplication,
  }) => {
    await pageTableauDeBord.ouvrirDossier('Cousin')
    await expect(pageApplication.titre).toContainText('Alexanne Cousin')

    await expect(pageDossierClient.onglet('Notes')).toHaveAccessibleName('Notes')
    await expect(pageDossierClient.onglet('Documents')).toHaveAccessibleName('Documents 1 notification non lue')
    await expect(pageDossierClient.boutonSuivre).toHaveText('Suivi')
    await pageApplication.allerALAccueil()

    await expect(pageTableauDeBord.notifications('Alexanne')).toHaveText(['1 nouveau document'])
  })

  test('marque comme lues les deux notifications en double d’un seul clic', async ({
    pageTableauDeBord,
    pageDossierClient,
    pageApplication,
  }) => {
    await pageTableauDeBord.ouvrirNotification('Alexanne', '1 nouveau document')
    await expect(pageDossierClient.documents.badges('Nouveau')).toHaveCount(1)

    await pageDossierClient.documents.badges('Nouveau').click()

    await expect(pageDossierClient.onglet('Documents')).toHaveAccessibleName('Documents')
    await pageApplication.allerALAccueil()
    await expect(pageTableauDeBord.listeDossiersSuivis.ligne('Alexanne')).toBeVisible()
    await expect(pageTableauDeBord.notifications('Alexanne')).toHaveCount(0)
  })

  test('ne liste pas le brouillon archivé parmi les documents à compléter', async ({ pageTableauDeBord }) => {
    await expect(pageTableauDeBord.listeDocumentsACompleter.lignes).toHaveCount(12)
    await expect(pageTableauDeBord.listeDocumentsACompleter.ligne('Alexanne Cousin')).toHaveCount(0)
  })
})

test.describe('Cas mineurs : dossier de 60 documents', () => {
  test.beforeEach(async ({ pageDossierClient, pageApplication }) => {
    await pageDossierClient.ouvrir(COUSIN)
    await expect(pageApplication.titre).toContainText('Alexanne Cousin')
  })

  test('affiche les 45 notes d’évolution sur une seule page', async ({ pageDossierClient }) => {
    await expect(pageDossierClient.notes.notes).toHaveCount(45)
  })

  test('affiche les 15 autres documents sur une seule page, sans le brouillon archivé', async ({
    pageDossierClient,
  }) => {
    await pageDossierClient.allerAOnglet('Documents')

    await expect(pageDossierClient.documents.liste.lignes).toHaveCount(15)
    await expect(pageDossierClient.documents.liste.ligne('Brouillon')).toHaveCount(0)
  })
})

test.describe('Cas mineurs : raccourci vers la note évolutive', () => {
  test('enregistre une note saisie par le raccourci sur le dossier choisi', async ({
    pageApplication,
    pageDocument,
    notification,
    pageDossierClient,
  }) => {
    await pageApplication.ouvrir()
    await pageApplication.navigation.allerA('Note rapide')
    await expect(pageApplication.titre).toHaveText('Note évolutive')
    await pageDocument.choisirClient('Alexanne', 'Alexanne Cousin')
    await pageDocument.remplir('Durée', '20')
    await pageDocument.remplir('Note', 'Appel de suivi par la saisie rapide.')
    await pageDocument.choisirStatut('Complété')

    await pageDocument.enregistrer()

    await expect(notification.message).toHaveText('Modifications enregistrées')
    await expect(pageDocument.champ('Durée')).toHaveValue('')
    await pageDossierClient.ouvrir(COUSIN)
    await expect(pageDossierClient.notes.notes).toHaveCount(46)
    await expect(pageDossierClient.notes.note('Appel de suivi par la saisie rapide.')).toBeVisible()
  })
})
