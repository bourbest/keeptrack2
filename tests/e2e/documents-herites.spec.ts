import { expect, test } from './fixtures'

// Fictitious seed data (server/src/testing/seed/legacy-documents.ts): documents as the old app stored them, on Lorrain
// Collet's file. Four "Suivi de rencontre" by admin (Lieu "Domicile" stored as ['2']; Humeur false, missing or null;
// titles stored as ''; keys of removed fields) and a completed evolution note by Camille Tremblay without duration nor
// text.
const COLLET = 'a6594994cc5b8dc2f9bfefec'
const HUMEUR_FAUX = '6a1f0000000000000000a001' // Lieu ['2'], Humeur false, unknown keys.
const CHAMPS_ABSENTS = '6a1f0000000000000000a002' // Humeur, Durée (min) missing; Compte rendu ''.
const ENREGISTRABLE = '6a1f0000000000000000a003' // Lieu ['1'], Humeur "Difficile", unknown keys.
const PARAGRAPHES_VIDES = '6a1f0000000000000000a004' // Humeur null; Compte rendu of empty paragraphs.
const NOTE_VIDE = '6a1f0000000000000000a005'
const REQUIS = 'Ce champ est requis'

test.describe('Documents hérités', () => {
  test('s’impriment avec le dossier', async ({ pageDossierClient, pageApplication }) => {
    await pageDossierClient.ouvrir(COLLET)
    await expect(pageApplication.titre).toHaveText('Lorrain Collet')

    await pageDossierClient.imprimer()

    await expect(pageDossierClient.titresDocumentsImprimes('Suivi de rencontre')).toHaveCount(4)
    await expect(pageDossierClient.titreNotesImpression).toBeVisible()
    await expect(pageApplication.titre).toHaveText('Lorrain Collet')
  })

  test('affiche le choix stocké en liste et laisse vide un bouton radio à faux', async ({
    pageDocument,
    pageApplication,
  }) => {
    await pageDocument.ouvrir(HUMEUR_FAUX)

    await expect(pageApplication.titre).toHaveText('Suivi de rencontre')
    await expect(pageDocument.liste('Lieu')).toHaveText('Domicile')
    for (const humeur of ['Bonne', 'Moyenne', 'Difficile'])
      await expect(pageDocument.boutonRadio('Humeur', humeur)).not.toBeChecked()
  })

  test('refuse un bouton radio requis à faux sur ce champ seulement', async ({ pageDocument, pageApplication }) => {
    await pageDocument.ouvrir(HUMEUR_FAUX)
    await expect(pageApplication.titre).toHaveText('Suivi de rencontre')

    await pageDocument.enregistrer()

    await expect(pageDocument.groupe('Humeur')).toContainText(REQUIS)
    await expect(pageDocument.liste('Lieu')).not.toHaveAccessibleDescription(REQUIS)
    await expect(pageDocument.champ('Durée (min)')).not.toHaveAccessibleDescription(REQUIS)
  })

  test('refuse les champs requis absents', async ({ pageDocument, pageApplication }) => {
    await pageDocument.ouvrir(CHAMPS_ABSENTS)
    await expect(pageApplication.titre).toHaveText('Suivi de rencontre')

    await pageDocument.enregistrer()

    await expect(pageDocument.groupe('Humeur')).toContainText(REQUIS)
    await expect(pageDocument.champ('Durée (min)')).toHaveAccessibleDescription(REQUIS)
    await expect(pageDocument.champ('Compte rendu')).toHaveAccessibleDescription(REQUIS)
  })

  test('refuse un texte riche fait de paragraphes vides', async ({ pageDocument, pageApplication }) => {
    await pageDocument.ouvrir(PARAGRAPHES_VIDES)
    await expect(pageApplication.titre).toHaveText('Suivi de rencontre')

    await pageDocument.enregistrer()

    await expect(pageDocument.champ('Compte rendu')).toHaveAccessibleDescription(REQUIS)
    await expect(pageDocument.groupe('Humeur')).toContainText(REQUIS)
  })

  test('enregistre tel quel un document hérité lisible', async ({
    page,
    pageDocument,
    pageApplication,
    notification,
  }) => {
    await pageDocument.ouvrir(ENREGISTRABLE)
    await expect(pageApplication.titre).toHaveText('Suivi de rencontre')
    await expect(pageDocument.liste('Lieu')).toHaveText('Bureau')

    await pageDocument.enregistrer()

    await expect(notification.message).toHaveText('Modifications enregistrées')
    await expect(page).toHaveURL(`/clients/${COLLET}/documents`)
  })

  test('affiche une note vide d’un autre auteur en lecture seule', async ({ pageDocument, pageApplication }) => {
    await pageDocument.ouvrir(NOTE_VIDE)

    await expect(pageApplication.titre).toHaveText('Note évolutive')
    await expect(pageDocument.avisLectureSeule).toBeVisible()
    await expect(pageDocument.auteur).toContainText('par Camille Tremblay')
  })
})
