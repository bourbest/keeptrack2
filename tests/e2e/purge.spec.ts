import { expect, test } from './fixtures'

// Fictitious seed data (server/src/testing/seed/seed.ts): 8 files untouched for more than 7 years, all archived but
// Angeline Gautier. Their last change is relative to today: never asserted. Accounts
// (server/src/testing/seed/accounts.ts), all with the same password: coordo (Dominique Bouchard) administers templates
// and accounts, without access to client files.
const PRENOMS = ['Acanthe', 'Angeline', 'Claire', 'Clotilde', 'Ève', 'Georges', 'Huguette', 'Soline']
const ACTIF = 'Angeline Gautier'
const ARCHIVE = 'Claire Robert'
const CONFIRMER = 'Supprimer définitivement'
const MOT_DE_PASSE = 'ok'

test.describe('Purge', () => {
  test.beforeEach(async ({ pageApplication }) => {
    await pageApplication.ouvrir()
    await pageApplication.navigation.allerA('Purge')
    await expect(pageApplication.titre).toHaveText('Purge')
  })

  test('liste les dossiers de plus de 7 ans, actifs comme archivés, par ordre de prénom', async ({ pagePurge }) => {
    await expect(pagePurge.compte).toHaveText('8 dossiers de plus de 7 ans à supprimer')
    await expect(pagePurge.liste.lignes).toHaveCount(8)
    await expect(pagePurge.liste.lignes).toContainText(PRENOMS)
    await expect(pagePurge.ligne(ACTIF)).toBeVisible()
    await expect(pagePurge.ligne(ARCHIVE)).toBeVisible()
  })

  test('ouvre le dossier d’un candidat', async ({ pagePurge, pageApplication }) => {
    await pagePurge.ouvrirDossier(ARCHIVE)

    await expect(pageApplication.titre).toHaveText(ARCHIVE)
  })

  test('revient à la purge depuis le dossier ouvert', async ({ pagePurge, pageDossierClient, pageApplication }) => {
    await pagePurge.ouvrirDossier(ARCHIVE)
    await expect(pageApplication.titre).toHaveText(ARCHIVE)

    await pageDossierClient.retourner()

    await expect(pageApplication.titre).toHaveText('Purge')
  })

  test('demande confirmation en annonçant le nombre de dossiers', async ({ pagePurge, dialogueConfirmation }) => {
    await pagePurge.supprimerDefinitivement()

    await expect(dialogueConfirmation.dialogue).toHaveAccessibleName('Supprimer définitivement 8 dossiers ?')
  })

  test('garde les dossiers si la suppression est annulée', async ({ pagePurge, dialogueConfirmation }) => {
    await pagePurge.supprimerDefinitivement()

    await dialogueConfirmation.annuler()

    await expect(dialogueConfirmation.dialogue).toBeHidden()
    await expect(pagePurge.liste.lignes).toHaveCount(8)
  })

  test('confirme le nombre de dossiers supprimés', async ({ pagePurge, dialogueConfirmation, notification }) => {
    await pagePurge.supprimerDefinitivement()

    await dialogueConfirmation.confirmer(CONFIRMER)

    await expect(notification.message).toHaveText('8 dossiers supprimés définitivement')
  })

  test('n’a plus rien à supprimer une fois la purge faite', async ({ pagePurge, dialogueConfirmation }) => {
    await pagePurge.supprimerDefinitivement()

    await dialogueConfirmation.confirmer(CONFIRMER)

    await expect(pagePurge.etatVide).toBeVisible()
    await expect(pagePurge.liste.tableau).toBeHidden()
    await expect(pagePurge.boutonSupprimer).toBeDisabled()
  })

  test('retire le dossier actif purgé de la liste des clients', async ({
    pagePurge,
    dialogueConfirmation,
    notification,
    pageApplication,
    pageClients,
  }) => {
    await pagePurge.supprimerDefinitivement()
    await dialogueConfirmation.confirmer(CONFIRMER)
    await expect(notification.message).toHaveText('8 dossiers supprimés définitivement')
    await pageApplication.navigation.allerA('Participants')
    await expect(pageApplication.titre).toHaveText('Participants')

    await pageClients.liste.rechercher(ACTIF)

    await expect(pageClients.etatVide).toHaveText(`Aucun dossier ne commence par « ${ACTIF} ».`)
  })
})

test.describe('Purge sans le droit de purger', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test.beforeEach(async ({ pageConnexion, pageApplication }) => {
    await pageConnexion.ouvrir()
    await pageConnexion.seConnecter('coordo', MOT_DE_PASSE)
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })

  test('cache l’entrée Purge du menu Administration', async ({ pageApplication }) => {
    await pageApplication.navigation.ouvrir()

    await expect(pageApplication.navigation.lien('Comptes')).toBeVisible()
    await expect(pageApplication.navigation.lien('Purge')).toBeHidden()
  })

  test('refuse la page', async ({ pagePurge, pageApplication }) => {
    await pagePurge.ouvrir()

    await expect(pageApplication.titre).toHaveText('Accès refusé')
  })
})
