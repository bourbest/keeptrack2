import { expect, test } from './fixtures'
import { lireTableur } from './telechargements'

// Fictitious seed data (server/src/testing/seed/timed-documents.ts): days stored with a time, as the old app left them,
// on Blanche Barre's file. Two "Suivi de rencontre" by admin: June 14, 2019 at 20 h 45 UTC ("Prochain suivi" June 14,
// 2024 at 04 h UTC, Montreal midnight in summer) and March 8, 2019 at 17 h UTC ("Prochain suivi" January 12, 2024 at
// 05 h UTC, Montreal midnight in winter). Notes: June 14, 2019 at 23 h 30 UTC (19 h 30 in Montreal) and June 15, 2019 at
// 03 h 30 UTC (June 14 at 23 h 30 in Montreal: shown on its UTC day, June 15, as the old app's lists); a draft note of
// Camille Tremblay (intervenant), June 14, 2019 at 20 h 45 UTC. No other seed document is dated in 2019.
const BARRE = '30fbda7b7b48ac9de36d9cae'
const APRES_MIDI = '6a1f0000000000000000b001'
const SUIVI = 'Suivi de rencontre'
const MOT_DE_PASSE = 'ok'

// The organism's time zone: a day read in the browser's zone would slip here.
test.use({ timezoneId: 'America/Montreal' })

test.describe('Documents datés avec une heure', () => {
  test('affiche le jour UTC dans les documents du dossier, le plus récent en premier', async ({
    pageDossierClient,
    pageApplication,
  }) => {
    await pageDossierClient.ouvrir(BARRE)
    await expect(pageApplication.titre).toHaveText('Blanche Barre')

    await pageDossierClient.allerAOnglet('Documents')

    await expect(pageDossierClient.documents.liste.lignes).toHaveCount(2)
    await expect(pageDossierClient.documents.liste.lignes).toContainText(['14 juin 2019', '8 mars 2019'])
  })

  test('affiche le jour UTC des notes, la nuit de Montréal au lendemain', async ({
    pageDossierClient,
    pageApplication,
  }) => {
    await pageDossierClient.ouvrir(BARRE)
    await expect(pageApplication.titre).toHaveText('Blanche Barre')

    await pageDossierClient.allerAOnglet('Notes')

    await expect(pageDossierClient.notes.notes).toHaveCount(3)
    await expect(pageDossierClient.notes.notes).toContainText(['15 juin 2019', '14 juin 2019', '14 juin 2019'])
  })

  test('affiche le jour du document et des valeurs date sur sa page', async ({ pageDocument, pageApplication }) => {
    await pageDocument.ouvrir(APRES_MIDI)

    await expect(pageApplication.titre).toHaveText(SUIVI)
    await expect(pageDocument.groupe('Date de la rencontre')).toHaveText(/^2019-06-14/)
    await expect(pageDocument.groupe('Prochain suivi')).toHaveText(/^2024-06-14/)
  })

  test('ne fait pas glisser les jours quand on enregistre tel quel', async ({
    page,
    pageDocument,
    pageDossierClient,
    pageApplication,
    notification,
  }) => {
    await pageDocument.ouvrir(APRES_MIDI)
    await expect(pageApplication.titre).toHaveText(SUIVI)

    await pageDocument.enregistrer()

    await expect(notification.message).toHaveText('Modifications enregistrées')
    await expect(page).toHaveURL(`/clients/${BARRE}/documents`)
    await expect(pageDossierClient.documents.liste.lignes).toContainText(['14 juin 2019', '8 mars 2019'])
    await pageDocument.ouvrir(APRES_MIDI)
    await expect(pageDocument.groupe('Date de la rencontre')).toHaveText(/^2019-06-14/)
    await expect(pageDocument.groupe('Prochain suivi')).toHaveText(/^2024-06-14/)
  })

  test('imprime le jour des documents et des valeurs date', async ({ page, pageDossierClient, pageApplication }) => {
    await pageDossierClient.ouvrir(BARRE)
    await expect(pageApplication.titre).toHaveText('Blanche Barre')

    await pageDossierClient.imprimer()

    await expect(pageDossierClient.titresDocumentsImprimes(SUIVI)).toHaveText([
      `${SUIVI} — 14 juin 2019`,
      `${SUIVI} — 8 mars 2019`,
    ])
    const principal = page.getByRole('main')
    await expect(principal.getByText('14 juin 2024', { exact: true })).toBeVisible()
    await expect(principal.getByText('12 janv. 2024', { exact: true })).toBeVisible()
  })

  test('garde dans le rapport les documents des deux bornes de la période', async ({
    pageApplication,
    pageRapports,
  }) => {
    await pageRapports.ouvrir()
    await expect(pageApplication.titre).toHaveText('Rapports')
    await pageRapports.choisirModele(SUIVI)

    await pageRapports.saisirPeriode('2019-03-08', '2019-06-14')
    expect((await lireTableur(await pageRapports.generer())).nombreDeLignes).toBe(1 + 2)

    await pageRapports.saisirPeriode('2019-06-14', '2019-06-14')
    expect((await lireTableur(await pageRapports.generer())).nombreDeLignes).toBe(1 + 1)

    await pageRapports.saisirPeriode('2019-03-09', '2019-06-13')
    expect((await lireTableur(await pageRapports.generer())).nombreDeLignes).toBe(1)
  })
})

test.describe('Brouillon daté avec une heure', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('affiche son jour au tableau de bord', async ({ pageConnexion, pageTableauDeBord }) => {
    await pageConnexion.ouvrir()

    await pageConnexion.seConnecter('intervenant', MOT_DE_PASSE)

    await expect(pageTableauDeBord.listeDocumentsACompleter.ligne('Blanche Barre')).toContainText('14 juin 2019')
  })
})
