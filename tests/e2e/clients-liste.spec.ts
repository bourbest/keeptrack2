import { expect, test } from './fixtures'
import { extensionTableur } from './telechargements'

// The mock's fictitious seed accounts (src/api/mock/seed/accounts.ts), all with the same password.
const MOT_DE_PASSE = 'ok'

test.describe('Liste des clients', () => {
  test.beforeEach(async ({ pageClients }) => {
    await pageClients.ouvrir()
  })

  test('liste les dossiers actifs par ordre de prénom, 25 par page', async ({ pageClients }) => {
    await expect(pageClients.liste.lignes).toHaveCount(25)
    await expect(pageClients.liste.lignes).toContainText(['Acacie', 'Achille', 'Adalbéron', 'Agilberte', 'Aldonce'])
    await expect(pageClients.plage).toHaveText('1–25 sur 132')
  })

  test('affiche la page suivante', async ({ page, pageClients }) => {
    await pageClients.liste.allerPageSuivante()

    await expect(pageClients.plage).toHaveText('26–50 sur 132')
    await expect(page).toHaveURL('/clients?page=2')
  })

  test('filtre les dossiers dont le prénom nom commence par la recherche', async ({ page, pageClients }) => {
    await pageClients.liste.rechercher('Berthe P')

    await expect(pageClients.liste.lignes).toHaveCount(1)
    await expect(pageClients.ligne('Berthe Perez')).toBeVisible()
    await expect(page).toHaveURL('/clients?search=Berthe+P')
  })

  test('indique qu’aucun dossier ne commence par la recherche', async ({ pageClients }) => {
    await pageClients.liste.rechercher('Zzz')

    await expect(pageClients.etatVide).toHaveText('Aucun dossier ne commence par « Zzz ».')
  })

  test('affiche les dossiers archivés', async ({ pageClients }) => {
    await pageClients.liste.afficherArchives()

    await expect(pageClients.liste.lignes).toHaveCount(18)
    await expect(pageClients.ligne('Acanthe Royer')).toBeVisible()
    await expect(pageClients.boutonExporter).toBeHidden()
  })

  test('compte les dossiers cochés', async ({ pageClients }) => {
    await pageClients.cocher('Acacie Louis', 'Achille Gautier')

    await expect(pageClients.selection).toHaveText('2 dossiers sélectionnés')
  })

  test('coche tous les dossiers de la page', async ({ pageClients }) => {
    await pageClients.toutSelectionner()

    await expect(pageClients.selection).toHaveText('25 dossiers sélectionnés')
    await expect(pageClients.caseDossier('Arsinoé Lefebvre')).toBeChecked()
  })

  test('oublie la sélection en changeant de page', async ({ pageClients }) => {
    await pageClients.cocher('Acacie Louis')

    await pageClients.liste.allerPageSuivante()
    await expect(pageClients.plage).toHaveText('26–50 sur 132')
    await pageClients.liste.allerPagePrecedente()

    await expect(pageClients.plage).toHaveText('1–25 sur 132')
    await expect(pageClients.caseDossier('Acacie Louis')).not.toBeChecked()
    await expect(pageClients.selection).toBeHidden()
  })

  test('archive les dossiers cochés après confirmation', async ({
    pageClients,
    dialogueConfirmation,
    notification,
  }) => {
    await pageClients.cocher('Acacie Louis', 'Achille Gautier')

    await pageClients.archiver()
    await expect(dialogueConfirmation.dialogue).toContainText('Archiver ces 2 dossiers ?')
    await dialogueConfirmation.confirmer('Archiver')

    await expect(notification.message).toHaveText('2 dossiers archivés')
    await expect(pageClients.ligne('Acacie Louis')).toBeHidden()
    await expect(pageClients.ligne('Achille Gautier')).toBeHidden()
    await expect(pageClients.plage).toHaveText('1–25 sur 130')
  })

  test('garde le dossier si l’archivage est annulé', async ({ pageClients, dialogueConfirmation }) => {
    await pageClients.cocher('Acacie Louis')
    await pageClients.archiver()

    await dialogueConfirmation.annuler()

    await expect(dialogueConfirmation.dialogue).toBeHidden()
    await expect(pageClients.caseDossier('Acacie Louis')).toBeChecked()
    await expect(pageClients.plage).toHaveText('1–25 sur 132')
  })

  test('restaure un dossier archivé', async ({ pageClients, notification }) => {
    await pageClients.liste.afficherArchives()
    await pageClients.cocher('Acanthe Royer')

    await pageClients.restaurer()

    await expect(notification.message).toHaveText('1 dossier restauré')
    await expect(pageClients.ligne('Acanthe Royer')).toBeHidden()
    await pageClients.liste.afficherActifs()
    await expect(pageClients.ligne('Acanthe Royer')).toBeVisible()
  })

  test('supprime définitivement un dossier archivé après confirmation', async ({
    pageClients,
    dialogueConfirmation,
    notification,
  }) => {
    await pageClients.liste.afficherArchives()
    await pageClients.cocher('Acanthe Royer')

    await pageClients.supprimer()
    await dialogueConfirmation.confirmer('Supprimer définitivement')

    await expect(notification.message).toHaveText('1 dossier supprimé')
    await expect(pageClients.ligne('Acanthe Royer')).toBeHidden()
    await expect(pageClients.liste.lignes).toHaveCount(17)
  })

  test('exporte les clients actifs', async ({ pageClients, modeApi }) => {
    const telechargement = await pageClients.exporter()

    expect(telechargement.suggestedFilename()).toBe(`participants.${extensionTableur(modeApi)}`)
  })

  test('revient à la recherche en quittant un dossier ouvert depuis la liste', async ({
    page,
    pageClients,
    pageDossierClient,
    pageApplication,
  }) => {
    await pageClients.liste.rechercher('Berthe P')
    await expect(pageClients.liste.lignes).toHaveCount(1)
    await pageClients.ouvrirDossier('Berthe Perez')
    await expect(pageApplication.titre).toHaveText('Berthe Perez')

    await pageDossierClient.retourner()

    await expect(page).toHaveURL('/clients?search=Berthe+P')
    await expect(pageClients.liste.recherche).toHaveValue('Berthe P')
    await expect(pageClients.liste.lignes).toHaveCount(1)
  })

  test('ouvre le formulaire de création', async ({ page, pageClients, pageApplication }) => {
    await pageClients.creerDossier()

    await expect(page).toHaveURL('/clients/new')
    await expect(pageApplication.titre).toHaveText('Nouveau dossier client')
  })
})

test.describe('Liste des clients selon le compte', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('refuse la liste à un compte sans accès aux dossiers', async ({ page, pageConnexion, pageApplication }) => {
    await pageConnexion.ouvrir()
    await pageConnexion.seConnecter('coordo', MOT_DE_PASSE)
    await expect(pageApplication.titre).toHaveText('Tableau de bord')

    await page.goto('/clients')

    await expect(pageApplication.titre).toHaveText('Accès refusé')
  })

  test('cache les dossiers bloqués pour l’utilisateur', async ({ pageConnexion, pageApplication, pageClients }) => {
    await pageConnexion.ouvrir()
    await pageConnexion.seConnecter('intervenant', MOT_DE_PASSE)
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
    await pageClients.ouvrir()

    await pageClients.liste.rechercher('Anceline')

    await expect(pageClients.etatVide).toHaveText('Aucun dossier ne commence par « Anceline ».')
  })
})
