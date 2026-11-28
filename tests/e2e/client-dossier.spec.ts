import { expect, test } from './fixtures'

// Fictitious seed files (server/src/testing/seed/seed.ts).
const BERTHE = '7f3a4ac6c6aebcddaf8b2ca0' // Followed by admin, unread notifications, no link.
const GEOFFROY = 'cfd3bac4a2e97fdcd1f87dff' // Not followed, linked to Moïse Richard and Aliénor Leroy.
const ANCELINE = '7abf13f3bbfaabedffddfefc' // Blocked for the intervenant account.
const INCONNU = '000000000000000000000000'
const MOT_DE_PASSE = 'ok'

test.describe('Dossier client', () => {
  test('ouvre l’onglet des notes d’évolution par défaut', async ({ page, pageDossierClient, pageApplication }) => {
    await pageDossierClient.ouvrir(BERTHE)

    await expect(pageApplication.titre).toHaveText('Berthe Perez')
    await expect(page).toHaveURL(`/clients/${BERTHE}/notes`)
    await expect(pageDossierClient.onglet("Notes d'évolution")).toHaveAttribute('aria-selected', 'true')
  })

  test('suit un dossier, qui rejoint le tableau de bord', async ({ pageDossierClient, pageTableauDeBord }) => {
    await pageDossierClient.ouvrir(GEOFFROY)
    await expect(pageDossierClient.boutonSuivre).toHaveText('Suivre')

    await pageDossierClient.basculerSuivi()

    await expect(pageDossierClient.boutonSuivre).toHaveText('Suivi')
    await expect(pageDossierClient.boutonSuivre).toHaveAttribute('aria-pressed', 'true')
    await pageTableauDeBord.ouvrir()
    await expect(pageTableauDeBord.listeDossiersSuivis.ligne('Geoffroy')).toBeVisible()
  })

  test('cesse de suivre un dossier', async ({ pageDossierClient }) => {
    await pageDossierClient.ouvrir(BERTHE)
    await expect(pageDossierClient.boutonSuivre).toHaveText('Suivi')

    await pageDossierClient.basculerSuivi()

    await expect(pageDossierClient.boutonSuivre).toHaveText('Suivre')
    await expect(pageDossierClient.boutonSuivre).toHaveAttribute('aria-pressed', 'false')
  })

  test('affiche une page introuvable pour un dossier inexistant', async ({ pageDossierClient, pageApplication }) => {
    await pageDossierClient.ouvrir(INCONNU)

    await expect(pageApplication.titre).toHaveText('Page introuvable')
  })

  test('ouvre la vue d’impression et en revient', async ({ page, pageDossierClient, pageApplication }) => {
    await pageDossierClient.ouvrir(BERTHE)
    await expect(pageApplication.titre).toHaveText('Berthe Perez')

    await pageDossierClient.imprimer()
    await expect(page).toHaveURL(`/clients/${BERTHE}/print`)
    await expect(pageDossierClient.titreNotesImpression).toBeVisible()
    await pageDossierClient.retourner()

    await expect(page).toHaveURL(`/clients/${BERTHE}/notes`)
  })

  test('ouvre le formulaire depuis le dossier', async ({ page, pageDossierClient, pageApplication }) => {
    await pageDossierClient.ouvrir(GEOFFROY)
    await expect(pageApplication.titre).toHaveText('Geoffroy Caron')

    await pageDossierClient.modifier()

    await expect(page).toHaveURL(`/clients/${GEOFFROY}/edit`)
    await expect(pageApplication.titre).toHaveText('Modifier Geoffroy Caron')
  })
})

test.describe('Liens entre dossiers', () => {
  test('lie un autre dossier', async ({ pageDossierClient, dialogueFormulaire, notification }) => {
    await pageDossierClient.ouvrir(BERTHE)
    await expect(pageDossierClient.aucunLien).toBeVisible()

    await pageDossierClient.ajouterLien()
    await pageDossierClient.rechercherDossierALier('Geoffroy')
    await pageDossierClient.choisirDossierALier('Geoffroy Caron')
    await dialogueFormulaire.soumettre('Créer le lien')

    await expect(notification.message).toHaveText('Lien créé')
    await expect(pageDossierClient.lienDossierLie('Geoffroy Caron')).toBeVisible()
    await expect(pageDossierClient.aucunLien).toBeHidden()
  })

  test('n’offre pas un dossier déjà lié', async ({ pageDossierClient }) => {
    await pageDossierClient.ouvrir(GEOFFROY)
    await expect(pageDossierClient.lienDossierLie('Moïse Richard')).toBeVisible()

    await pageDossierClient.ajouterLien()
    await pageDossierClient.rechercherDossierALier('Moïse')

    await expect(pageDossierClient.optionDossierALier('Moïse Richard')).toContainText('Déjà lié')
    await expect(pageDossierClient.optionDossierALier('Moïse Richard')).toHaveAttribute('aria-disabled', 'true')
  })

  test('exige un dossier à lier', async ({ pageDossierClient, dialogueFormulaire }) => {
    await pageDossierClient.ouvrir(BERTHE)
    await pageDossierClient.ajouterLien()

    await dialogueFormulaire.soumettre('Créer le lien')

    await expect(pageDossierClient.dossierALier).toHaveAccessibleDescription('Ce champ est requis')
  })

  test('retire un lien après confirmation', async ({ pageDossierClient, dialogueConfirmation }) => {
    await pageDossierClient.ouvrir(GEOFFROY)

    await pageDossierClient.retirerLien('Moïse Richard')
    await expect(dialogueConfirmation.dialogue).toContainText('Retirer le lien avec Moïse Richard ?')
    await dialogueConfirmation.confirmer('Retirer le lien')

    await expect(pageDossierClient.lienDossierLie('Moïse Richard')).toBeHidden()
    await expect(pageDossierClient.lienDossierLie('Aliénor Leroy')).toBeVisible()
  })

  test('ouvre un dossier lié, puis revient au premier', async ({ page, pageDossierClient, pageApplication }) => {
    await pageDossierClient.ouvrir(GEOFFROY)

    await pageDossierClient.ouvrirDossierLie('Moïse Richard')
    await expect(pageApplication.titre).toHaveText('Moïse Richard')
    await pageDossierClient.retourner()

    await expect(page).toHaveURL(`/clients/${GEOFFROY}/notes`)
    await expect(pageApplication.titre).toHaveText('Geoffroy Caron')
  })
})

test.describe('Dossier client selon le compte', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('refuse un dossier bloqué pour l’utilisateur', async ({ pageConnexion, pageApplication, pageDossierClient }) => {
    await pageConnexion.ouvrir()
    await pageConnexion.seConnecter('intervenant', MOT_DE_PASSE)
    await expect(pageApplication.titre).toHaveText('Tableau de bord')

    await pageDossierClient.ouvrir(ANCELINE)

    await expect(pageApplication.titre).toHaveText('Accès refusé')
  })
})
