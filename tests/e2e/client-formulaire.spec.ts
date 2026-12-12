import { expect, test } from './fixtures'

const GEOFFROY = 'cfd3bac4a2e97fdcd1f87dff' // Fictitious seed file (server/src/testing/seed/seed.ts).

const IDENTITE = { prenom: 'Client', nom: 'Test', sexe: 'Femme', type: 'Participant', pronom: 'Elle' }
const ADRESSE = { numero: '123', rue: 'rue Fictive', ville: 'Québec', codePostal: 'G1A 1A1' }

test.describe('Création d’un dossier client', () => {
  test.beforeEach(async ({ pageFormulaireClient, pageApplication }) => {
    await pageFormulaireClient.ouvrirCreation()
    await expect(pageApplication.titre).toHaveText('Nouveau dossier participant')
  })

  test('crée le dossier et l’ouvre', async ({ page, pageFormulaireClient, pageApplication, notification }) => {
    await pageFormulaireClient.remplirIdentite(IDENTITE)
    await pageFormulaireClient.remplirAdresse(ADRESSE)

    await pageFormulaireClient.enregistrer()

    await expect(notification.message).toHaveText('Modifications enregistrées')
    await expect(pageApplication.titre).toHaveText('Client Test')
    await expect(page).toHaveURL(/\/clients\/[0-9a-f]{24}\/notes$/)
  })

  test('ajoute le nouveau dossier à la liste', async ({
    pageFormulaireClient,
    pageApplication,
    pageDossierClient,
    pageClients,
  }) => {
    await pageFormulaireClient.remplirIdentite(IDENTITE)
    await pageFormulaireClient.remplirAdresse(ADRESSE)
    await pageFormulaireClient.enregistrer()
    await expect(pageApplication.titre).toHaveText('Client Test')

    // In the app: a reload would boot it again.
    await pageDossierClient.retourner()
    await expect(pageApplication.titre).toHaveText('Participants')
    await pageClients.liste.rechercher('Client Test')

    await expect(pageClients.ligne('Client Test')).toBeVisible()
  })

  test('exige les champs obligatoires', async ({ page, pageFormulaireClient }) => {
    await pageFormulaireClient.enregistrer()

    for (const champ of [
      pageFormulaireClient.prenom,
      pageFormulaireClient.nom,
      pageFormulaireClient.typeClient,
      pageFormulaireClient.numero,
      pageFormulaireClient.rue,
      pageFormulaireClient.ville,
      pageFormulaireClient.codePostal,
    ])
      await expect(champ).toHaveAccessibleDescription('Ce champ est requis')
    await expect(pageFormulaireClient.sexe).toContainText('Ce champ est requis')
    await expect(pageFormulaireClient.pronom).toContainText('Ce champ est requis')
    await expect(page).toHaveURL('/clients/new')
  })

  test('refuse un courriel invalide', async ({ page, pageFormulaireClient }) => {
    await pageFormulaireClient.remplirIdentite(IDENTITE)
    await pageFormulaireClient.remplirAdresse(ADRESSE)
    await pageFormulaireClient.courriel.fill('client@exemple')

    await pageFormulaireClient.enregistrer()

    await expect(pageFormulaireClient.courriel).toHaveAccessibleDescription('Courriel invalide')
    await expect(page).toHaveURL('/clients/new')
  })

  test('refuse un numéro de téléphone invalide', async ({ page, pageFormulaireClient }) => {
    await pageFormulaireClient.remplirIdentite(IDENTITE)
    await pageFormulaireClient.remplirAdresse(ADRESSE)
    await pageFormulaireClient.telephonePrincipal.fill('555-1234')

    await pageFormulaireClient.enregistrer()

    await expect(pageFormulaireClient.telephonePrincipal).toHaveAccessibleDescription(
      'Numéro de téléphone invalide (ex. : 418-555-1234)',
    )
    await expect(page).toHaveURL('/clients/new')
  })

  test('refuse un code postal invalide', async ({ page, pageFormulaireClient }) => {
    await pageFormulaireClient.remplirIdentite(IDENTITE)
    await pageFormulaireClient.remplirAdresse({ ...ADRESSE, codePostal: '12345' })

    await pageFormulaireClient.enregistrer()

    await expect(pageFormulaireClient.codePostal).toHaveAccessibleDescription('Code postal invalide (ex. : G1A 1A1)')
    await expect(page).toHaveURL('/clients/new')
  })

  test('revient à la liste si l’utilisateur annule', async ({ page, pageFormulaireClient, pageApplication }) => {
    await pageFormulaireClient.annuler()

    await expect(page).toHaveURL('/clients')
    await expect(pageApplication.titre).toHaveText('Participants')
  })
})

test.describe('Modification d’un dossier client', () => {
  test.beforeEach(async ({ pageFormulaireClient, pageApplication }) => {
    await pageFormulaireClient.ouvrirModification(GEOFFROY)
    await expect(pageApplication.titre).toHaveText('Modifier Geoffroy Caron')
  })

  test('affiche les valeurs du dossier', async ({ pageFormulaireClient }) => {
    await expect(pageFormulaireClient.prenom).toHaveValue('Geoffroy')
    await expect(pageFormulaireClient.nom).toHaveValue('Caron')
  })

  test('enregistre les modifications et revient au dossier', async ({
    page,
    pageFormulaireClient,
    pageApplication,
    notification,
  }) => {
    await pageFormulaireClient.nom.fill('Test')

    await pageFormulaireClient.enregistrer()

    await expect(notification.message).toHaveText('Modifications enregistrées')
    await expect(page).toHaveURL(`/clients/${GEOFFROY}/notes`)
    await expect(pageApplication.titre).toHaveText('Geoffroy Test')
  })

  test('demande confirmation avant d’abandonner des modifications', async ({
    page,
    pageFormulaireClient,
    dialogueConfirmation,
    pageApplication,
  }) => {
    await pageFormulaireClient.nom.fill('Test')

    await pageFormulaireClient.annuler()
    await expect(dialogueConfirmation.dialogue).toContainText('Abandonner les modifications ?')
    await dialogueConfirmation.confirmer('Abandonner')

    await expect(page).toHaveURL(`/clients/${GEOFFROY}/notes`)
    await expect(pageApplication.titre).toHaveText('Geoffroy Caron')
  })

  test('reste sur le formulaire si l’utilisateur garde ses modifications', async ({
    page,
    pageFormulaireClient,
    dialogueConfirmation,
  }) => {
    await pageFormulaireClient.nom.fill('Test')

    await pageFormulaireClient.annuler()
    await dialogueConfirmation.annuler()

    await expect(page).toHaveURL(`/clients/${GEOFFROY}/edit`)
    await expect(pageFormulaireClient.nom).toHaveValue('Test')
  })
})
