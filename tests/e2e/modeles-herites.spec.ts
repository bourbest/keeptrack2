import { expect, test } from './fixtures'
import { lireTableur } from './telechargements'

// Fictitious seed data (server/src/testing/seed/legacy-templates.ts): a template built in the old editor, "Bilan de
// participation", and its archived homonym, with documents by admin on Aymonde Meyer's file. The active one: titles'
// levels stored as strings, HTML in its paragraphs ("Une fois par mois.", "Important :" in bold), "Assiduité" stored on
// its archived choice "Irrégulière", a checkbox "Collation prise" then a radio list "Satisfaction" (last of its section,
// stored without order) sharing one id, whose value is the radio list's, and 65 sections of fillers ("Question 1" to
// "Question 65"): 69 sections, 276 nodes (production's largest has 274). An evolution note of admin keeps the value of a
// removed date field. A third document on the active one (long-texts.ts, Jeannot Legrand's file) is reported too.
const MEYER = '6cb7a2dfeb9a8c2dbda872d2'
const MODELE = '6a1f0000000000000000c001'
const BILAN = '6a1f0000000000000000c101' // "Satisfaction": "Neutre".
const BILAN_SANS_SATISFACTION = '6a1f0000000000000000c102'
const BILAN_ARCHIVE = '6a1f0000000000000000c103' // On the archived homonym.
const NOTE_CHAMP_RETIRE = '6a1f0000000000000000c104'
const NOM = 'Bilan de participation'
const REQUIS = 'Ce champ est requis'

test.describe('Modèles hérités', () => {
  test('affiche un document : titres, paragraphes en HTML, choix archivé, id en double une seule fois', async ({
    pageDocument,
    pageApplication,
  }) => {
    await pageDocument.ouvrir(BILAN)

    await expect(pageApplication.titre).toHaveText(NOM)
    for (const titre of ['Bilan', 'Repas', 'Appréciation', 'Suivi'])
      await expect(pageDocument.principal.getByRole('heading', { name: titre, exact: true })).toBeVisible()
    await expect(pageDocument.principal.getByText('Une fois par mois.')).toBeVisible()
    await expect(pageDocument.principal.locator('b', { hasText: 'Important :' })).toBeVisible()
    await expect(pageDocument.boutonRadio('Assiduité', 'Irrégulière')).toBeChecked()
    await expect(pageDocument.groupe('Satisfaction')).toHaveCount(1)
    await expect(pageDocument.boutonRadio('Satisfaction', 'Neutre')).toBeChecked()
    await expect(pageDocument.caseACocher('Collation prise')).toHaveCount(0)
    await expect(pageDocument.caseACocher('Repas pris')).toBeChecked()
    // Stored without order: last of its section, after the "Suivi" title.
    const suivi = await pageDocument.principal.getByRole('heading', { name: 'Suivi', exact: true }).boundingBox()
    const satisfaction = await pageDocument.groupe('Satisfaction').boundingBox()
    expect(satisfaction!.y).toBeGreaterThan(suivi!.y)
    await expect(pageDocument.champ('Question 65')).toBeVisible()
  })

  test('enregistre tel quel un document du modèle hérité', async ({
    page,
    pageDocument,
    pageApplication,
    notification,
  }) => {
    await pageDocument.ouvrir(BILAN)
    await expect(pageApplication.titre).toHaveText(NOM)

    await pageDocument.enregistrer()

    await expect(notification.message).toHaveText('Modifications enregistrées')
    await expect(page).toHaveURL(`/clients/${MEYER}/documents`)
    await pageDocument.ouvrir(BILAN)
    await expect(pageDocument.boutonRadio('Satisfaction', 'Neutre')).toBeChecked()
    await expect(pageDocument.boutonRadio('Assiduité', 'Irrégulière')).toBeChecked()
  })

  test('refuse l’id en double sans valeur sur son champ seulement', async ({
    pageDocument,
    pageApplication,
    notification,
  }) => {
    await pageDocument.ouvrir(BILAN_SANS_SATISFACTION)
    await expect(pageApplication.titre).toHaveText(NOM)

    await pageDocument.enregistrer()

    await expect(pageDocument.groupe('Satisfaction')).toContainText(REQUIS)
    await expect(pageDocument.groupe('Assiduité')).not.toContainText(REQUIS)
    await pageDocument.choisirOption('Satisfaction', 'Satisfait')
    await pageDocument.enregistrer()
    await expect(notification.message).toHaveText('Modifications enregistrées')
  })

  test('ouvre et enregistre un document du modèle archivé homonyme', async ({
    pageDocument,
    pageApplication,
    notification,
  }) => {
    await pageDocument.ouvrir(BILAN_ARCHIVE)
    await expect(pageApplication.titre).toHaveText(NOM)
    await expect(pageDocument.champ('Commentaires du bilan')).toHaveValue('Bilan fait avant le changement de modèle.')

    await pageDocument.remplir('Commentaires du bilan', 'Bilan revu.')
    await pageDocument.enregistrer()

    await expect(notification.message).toHaveText('Modifications enregistrées')
  })

  test('enregistre une note qui garde la valeur d’un champ retiré', async ({
    pageDocument,
    pageApplication,
    notification,
  }) => {
    await pageDocument.ouvrir(NOTE_CHAMP_RETIRE)
    await expect(pageApplication.titre).toHaveText('Note évolutive')

    await pageDocument.remplir('Durée', '50')
    await pageDocument.enregistrer()

    await expect(notification.message).toHaveText('Modifications enregistrées')
  })

  test('imprime les documents des deux modèles homonymes', async ({ page, pageDossierClient, pageApplication }) => {
    await pageDossierClient.ouvrir(MEYER)
    await expect(pageApplication.titre).toHaveText('Aymonde Meyer')

    await pageDossierClient.imprimer()

    await expect(pageDossierClient.titresDocumentsImprimes(NOM)).toHaveCount(3)
    const principal = page.getByRole('main')
    await expect(principal.getByText('Une fois par mois.')).toHaveCount(2)
    await expect(principal.getByText('Collation prise', { exact: true })).toHaveCount(0)
    await expect(principal.getByText('Satisfaction', { exact: true })).toHaveCount(2)
  })

  test('propose le modèle actif une seule fois pour un nouveau document et un rapport', async ({
    pageDossierClient,
    pageApplication,
    pageRapports,
  }) => {
    await pageDossierClient.ouvrir(MEYER)
    await expect(pageApplication.titre).toHaveText('Aymonde Meyer')
    await pageDossierClient.allerAOnglet('Documents')
    await expect(pageDossierClient.documents.liste.lignes).toHaveCount(3)

    await pageDossierClient.documents.ouvrirChoixDuModele()
    await expect(pageDossierClient.documents.optionModele(NOM)).toHaveCount(1)

    await pageRapports.ouvrir()
    await pageRapports.ouvrirListeModeles()
    await expect(pageRapports.optionModele(NOM)).toHaveCount(1)
  })

  test('rapporte l’id en double par sa liste de boutons radio', async ({ pageRapports }) => {
    await pageRapports.ouvrir()
    await pageRapports.choisirModele(NOM)
    await pageRapports.saisirPeriode('2000-01-01', '2099-12-31')

    const tableur = await lireTableur(await pageRapports.generer())

    expect(tableur.entete).toContain('Satisfaction')
    expect(tableur.entete).not.toContain('Collation prise')
    expect(tableur.nombreDeLignes).toBe(1 + 3)
  })

  test('ouvre le modèle dans l’éditeur et l’enregistre sans perte', async ({
    pageEditeurModele,
    pageDocument,
    notification,
  }) => {
    await pageEditeurModele.ouvrir(MODELE)
    await expect(pageEditeurModele.nom).toHaveValue(NOM)
    await expect(pageEditeurModele.principal.getByRole('group', { name: /^Section \d+ · / })).toHaveCount(69)
    await expect(pageEditeurModele.champsDeLaSection(4)).toHaveCount(3)
    await expect(pageEditeurModele.champsDeLaSection(4).last()).toContainText('Satisfaction')
    await expect(pageEditeurModele.champ('Case à cocher', 'Collation prise')).toHaveCount(0)

    await pageEditeurModele.enregistrer()

    await expect(notification.message).toHaveText('Modèle enregistré')
    await pageDocument.ouvrir(BILAN)
    await expect(pageDocument.boutonRadio('Satisfaction', 'Neutre')).toBeChecked()
    await expect(pageDocument.caseACocher('Collation prise')).toHaveCount(0)
    await expect(pageDocument.principal.locator('b', { hasText: 'Important :' })).toBeVisible()
  })
})
