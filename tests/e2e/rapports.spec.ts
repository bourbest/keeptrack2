import { readFile } from 'node:fs/promises'
import type { Download } from '@playwright/test'
import { expect, test } from './fixtures'

// Fictitious seed data (src/api/mock/seed/seed.ts, form-templates.ts): 24 active templates, of which "Participant" (the
// client file, never offered); "Ancien questionnaire" is archived. "Inscription à une activité" has 13 documents, all
// within the last 400 days: 12 completed quick entries and 1 draft. Seed dates are relative to today: the periods used
// here either hold every document or lie entirely in the future. The mock answers a CSV, not an Excel file.
// Accounts: intervenant (Camille Tremblay) may not make reports.
const INSCRIPTION = 'Inscription à une activité'
const TOUT = ['2000-01-01', '2099-12-31'] as const
const MOT_DE_PASSE = 'ok'

/** The file's lines: its header, then one per document. */
const lignes = async (telechargement: Download) => (await readFile(await telechargement.path(), 'utf8')).split('\r\n')

test.describe('Rapports', () => {
  test.beforeEach(async ({ pageApplication }) => {
    await pageApplication.ouvrir()
    await pageApplication.navigation.allerA('Rapports')
    await expect(pageApplication.titre).toHaveText('Rapports')
  })

  test('propose l’année en cours, brouillons compris', async ({ pageRapports }) => {
    const annee = new Date().getFullYear()

    await expect(pageRapports.du).toHaveText(new RegExp(`^${annee}-01-01`))
    await expect(pageRapports.au).toHaveText(new RegExp(`^${annee}-12-31`))
    await expect(pageRapports.caseExclureBrouillons).not.toBeChecked()
  })

  test('propose les modèles actifs par ordre alphabétique, sans le dossier client', async ({ pageRapports }) => {
    await pageRapports.ouvrirListeModeles()

    await expect(pageRapports.optionsModeles).toHaveCount(23)
    await expect(pageRapports.optionModele('Participant')).toHaveCount(0)
    await expect(pageRapports.optionModele('Ancien questionnaire')).toHaveCount(0)
    const noms = await pageRapports.optionsModeles.allTextContents()
    expect(noms).toEqual(noms.toSorted((a, b) => a.localeCompare(b, 'fr')))
  })

  test('télécharge le rapport du modèle choisi, nommé d’après le modèle', async ({ pageRapports }) => {
    await pageRapports.choisirModele(INSCRIPTION)

    const telechargement = await pageRapports.generer()

    expect(telechargement.suggestedFilename()).toBe(`${INSCRIPTION}.csv`)
    expect((await lignes(telechargement))[0]).toContain('Id document;Date du document')
  })

  test('compte les documents de la période, brouillons compris', async ({ pageRapports }) => {
    await pageRapports.choisirModele(INSCRIPTION)
    await pageRapports.saisirPeriode(...TOUT)

    const telechargement = await pageRapports.generer()

    expect(await lignes(telechargement)).toHaveLength(1 + 13)
  })

  test('exclut les brouillons sur demande', async ({ pageRapports }) => {
    await pageRapports.choisirModele(INSCRIPTION)
    await pageRapports.saisirPeriode(...TOUT)
    await pageRapports.exclureLesBrouillons()

    const telechargement = await pageRapports.generer()

    expect(await lignes(telechargement)).toHaveLength(1 + 12)
  })

  test('ne garde aucun document hors de la période', async ({ pageRapports }) => {
    await pageRapports.choisirModele(INSCRIPTION)
    await pageRapports.saisirPeriode('2099-01-01', '2099-12-31')

    const telechargement = await pageRapports.generer()

    expect(await lignes(telechargement)).toHaveLength(1)
  })

  test('garde le formulaire rempli pour le rapport suivant', async ({ pageRapports }) => {
    await pageRapports.choisirModele(INSCRIPTION)
    await pageRapports.saisirPeriode(...TOUT)
    await pageRapports.exclureLesBrouillons()

    await pageRapports.generer()

    await expect(pageRapports.modele).toHaveText(INSCRIPTION)
    await expect(pageRapports.du).toHaveText(/^2000-01-01/)
    await expect(pageRapports.au).toHaveText(/^2099-12-31/)
    await expect(pageRapports.caseExclureBrouillons).toBeChecked()
  })

  test('exige le modèle et les deux dates', async ({ pageRapports }) => {
    await pageRapports.effacerPeriode()

    await pageRapports.demanderLaGeneration()

    await expect(pageRapports.modele).toHaveAccessibleDescription('Ce champ est requis')
    await expect(pageRapports.du).toHaveAccessibleDescription('Ce champ est requis')
    await expect(pageRapports.au).toHaveAccessibleDescription('Ce champ est requis')
  })

  test('refuse une fin de période antérieure au début', async ({ pageRapports }) => {
    await pageRapports.choisirModele(INSCRIPTION)
    await pageRapports.saisirPeriode('2099-01-01', '2098-12-31')

    await pageRapports.demanderLaGeneration()

    await expect(pageRapports.au).toHaveAccessibleDescription('Doit être égale ou postérieure à la date de début')
  })
})

test.describe('Rapports sans le droit de les consulter', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test.beforeEach(async ({ pageConnexion, pageApplication }) => {
    await pageConnexion.ouvrir()
    await pageConnexion.seConnecter('intervenant', MOT_DE_PASSE)
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })

  test('cache l’entrée Rapports du menu', async ({ pageApplication }) => {
    await pageApplication.navigation.ouvrir()

    await expect(pageApplication.navigation.lien('Clients')).toBeVisible()
    await expect(pageApplication.navigation.lien('Rapports')).toBeHidden()
  })

  test('refuse la page', async ({ pageRapports, pageApplication }) => {
    await pageRapports.ouvrir()

    await expect(pageApplication.titre).toHaveText('Accès refusé')
  })
})
