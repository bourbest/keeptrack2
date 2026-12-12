import { expect, test } from './fixtures'

// Fictitious seed templates (server/src/testing/seed/form-templates.ts, legacy-templates.ts): 25 active ones (the system
// "Participant" and "Note évolutive", "Suivi de rencontre", "Inscription à une activité", "Bilan de participation" and 20
// small ones such as "Zoothérapie", "Suivi téléphonique", "Visite à domicile"), and two archived: "Ancien questionnaire"
// and a namesake of "Bilan de participation". Maurice Aubert's file is in the seed too.
const MOT_DE_PASSE = 'ok'

test.describe('Liste des modèles', () => {
  test.beforeEach(async ({ pageModeles, pageApplication }) => {
    await pageModeles.ouvrir()
    await expect(pageApplication.titre).toHaveText('Modèles de formulaire')
  })

  test('liste les modèles actifs par ordre de nom', async ({ pageModeles }) => {
    await expect(pageModeles.liste.lignes).toHaveCount(25)
    await expect(pageModeles.liste.lignes.first()).toContainText('Accompagnement au logement')
    await expect(pageModeles.liste.lignes.last()).toContainText('Zoothérapie')
    await expect(pageModeles.ligne('Ancien questionnaire')).toHaveCount(0)
  })

  test('filtre les modèles dont le nom commence par la recherche', async ({ page, pageModeles }) => {
    await pageModeles.liste.rechercher('suivi')

    await expect(pageModeles.liste.lignes).toHaveCount(2)
    await expect(pageModeles.liste.lignes).toContainText(['Suivi de rencontre', 'Suivi téléphonique'])
    await expect(page).toHaveURL('/form-templates?search=suivi')
  })

  test('indique qu’aucun modèle ne commence par la recherche', async ({ pageModeles }) => {
    await pageModeles.liste.rechercher('Zzz')

    await expect(pageModeles.etatVide).toHaveText('Aucun modèle ne commence par « Zzz ».')
  })

  test('affiche les modèles archivés', async ({ pageModeles }) => {
    await pageModeles.liste.afficherArchives()

    await expect(pageModeles.liste.lignes).toHaveCount(2)
    await expect(pageModeles.ligne('Ancien questionnaire')).toBeVisible()
    await expect(pageModeles.ligne('Bilan de participation')).toBeVisible()
  })

  test('marque les modèles système, qui ne se cochent pas', async ({ pageModeles }) => {
    await expect(pageModeles.puceSysteme('Participant')).toBeVisible()
    await expect(pageModeles.caseModele('Participant')).toBeDisabled()
    await expect(pageModeles.caseModele('Note évolutive')).toBeDisabled()
    await expect(pageModeles.caseModele('Zoothérapie')).toBeEnabled()
  })

  test('archive les modèles cochés après confirmation', async ({ pageModeles, dialogueConfirmation, notification }) => {
    await pageModeles.cocher('Zoothérapie', 'Visite à domicile')

    await pageModeles.archiver()
    await expect(dialogueConfirmation.dialogue).toContainText('Archiver ces 2 modèles ?')
    await dialogueConfirmation.confirmer('Archiver')

    await expect(notification.message).toHaveText('2 modèles archivés')
    await expect(pageModeles.liste.lignes).toHaveCount(23)
    await expect(pageModeles.selection).toBeHidden()
    await pageModeles.liste.afficherArchives()
    await expect(pageModeles.ligne('Zoothérapie')).toBeVisible()
  })

  test('n’archive rien si l’archivage est annulé', async ({ pageModeles, dialogueConfirmation }) => {
    await pageModeles.cocher('Zoothérapie')

    await pageModeles.archiver()
    await dialogueConfirmation.annuler()

    await expect(pageModeles.liste.lignes).toHaveCount(25)
    await expect(pageModeles.caseModele('Zoothérapie')).toBeChecked()
  })

  test('restaure un modèle archivé', async ({ pageModeles, notification }) => {
    await pageModeles.liste.afficherArchives()
    await pageModeles.cocher('Ancien questionnaire')

    await pageModeles.restaurer()

    await expect(notification.message).toHaveText('1 modèle récupéré')
    await expect(pageModeles.ligne('Ancien questionnaire')).toHaveCount(0)
    await expect(pageModeles.liste.lignes).toHaveCount(1)
    await pageModeles.liste.afficherActifs()
    await expect(pageModeles.ligne('Ancien questionnaire')).toBeVisible()
  })

  test('ne propose plus un modèle archivé pour un nouveau document', async ({
    pageModeles,
    dialogueConfirmation,
    notification,
    pageApplication,
    pageClients,
    pageDossierClient,
  }) => {
    await pageModeles.cocher('Zoothérapie')
    await pageModeles.archiver()
    await dialogueConfirmation.confirmer('Archiver')
    await expect(notification.message).toHaveText('1 modèle archivé')

    await pageApplication.navigation.allerA('Participants')
    await pageClients.liste.rechercher('Maurice')
    await pageClients.ouvrirDossier('Maurice Aubert')
    await expect(pageApplication.titre).toHaveText('Maurice Aubert')
    await pageDossierClient.allerAOnglet('Documents')
    await pageDossierClient.documents.ouvrirChoixDuModele()

    await expect(pageDossierClient.documents.optionModele('Visite à domicile')).toBeVisible()
    await expect(pageDossierClient.documents.optionModele('Zoothérapie')).toHaveCount(0)
  })

  test('ouvre un modèle dans l’éditeur', async ({ page, pageModeles, pageEditeurModele }) => {
    await pageModeles.ouvrirModele('Suivi de rencontre')

    await expect(pageEditeurModele.nom).toHaveValue('Suivi de rencontre')
    await expect(page).toHaveURL('/form-templates/6a1f00000000000000000001')
  })

  test('ouvre un nouveau modèle à une section vide', async ({ page, pageModeles, pageEditeurModele }) => {
    await pageModeles.creerModele()

    await expect(pageEditeurModele.nom).toHaveValue('Nouveau modèle de formulaire')
    await expect(page).toHaveURL('/form-templates/new')
    await expect(pageEditeurModele.section(1)).toContainText('Section vide')
    await expect(pageEditeurModele.section(2)).toHaveCount(0)
  })
})

test.describe('Modèles selon le compte', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test.beforeEach(async ({ pageConnexion, pageApplication }) => {
    await pageConnexion.ouvrir()
    await pageConnexion.seConnecter('intervenant', MOT_DE_PASSE)
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })

  test('cache l’entrée Modèles du menu sans le droit de gérer les formulaires', async ({ pageApplication }) => {
    await pageApplication.navigation.ouvrir()

    await expect(pageApplication.navigation.lien('Participants')).toBeVisible()
    await expect(pageApplication.navigation.lien('Modèles de formulaire')).toBeHidden()
  })

  test('refuse la liste sans le droit de gérer les formulaires', async ({ pageModeles, pageApplication }) => {
    await pageModeles.ouvrir()

    await expect(pageApplication.titre).toHaveText('Accès refusé')
  })
})
