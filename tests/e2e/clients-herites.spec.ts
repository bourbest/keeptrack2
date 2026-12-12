import { expect, test } from './fixtures'
import { lireTableur } from './telechargements'

// Fictitious seed data (server/src/testing/seed/legacy-clients.ts): client files as the old app stored them, all
// without pronoun nor `acceptPublipostageModifiedOn`. Marie-Ève Gagnon-Roy: no phone nor email, "-" for every address
// part, `originId` null, born March 10, 1984 (stored at 05 h UTC), no notes. Jean-François D'Amours: free phones, an
// email with a space, a lowercase postal code, notes in plain text. Élise L'Heureux: a phone without message option, an
// email without a domain dot, a postal code of letters, civic number "10-12".
const GAGNON_ROY = '6a1f0000000000000000c001'
const DAMOURS = '6a1f0000000000000000c002'
const LHEUREUX = '6a1f0000000000000000c003'
const REQUIS = 'Ce champ est requis'

// The organism's time zone: the birth date's 05 h UTC is the evening before in Montreal.
test.use({ timezoneId: 'America/Montreal' })

test.describe('Dossiers hérités', () => {
  test('affiche les valeurs libres sur la fiche', async ({ page, pageDossierClient, pageApplication }) => {
    await pageDossierClient.ouvrir(DAMOURS)

    await expect(pageApplication.titre).toHaveText("Jean-François D'Amours")
    const principal = page.getByRole('main')
    await expect(principal.getByRole('link', { name: 'jf damours@exemple.ca' })).toBeVisible()
    await expect(principal.getByText('418 555-0142 cell', { exact: true })).toBeVisible()
    await expect(principal.getByText('Travail : 418-555-0199 (Nom et numéro seulement)')).toBeVisible()
    await expect(principal.getByText('12A rue des Érables')).toBeVisible()
    await expect(principal.getByText('Québec g1r 4p5')).toBeVisible()
    await expect(principal.getByText('Préfère le matin')).toBeVisible()
  })

  test('affiche la date de naissance stockée à 5 h UTC à son jour, sans pronom ni notes', async ({
    page,
    pageDossierClient,
    pageApplication,
  }) => {
    await pageDossierClient.ouvrir(GAGNON_ROY)

    await expect(pageApplication.titre).toHaveText('Marie-Ève Gagnon-Roy')
    await expect(page.getByRole('main').getByText(/10 mars 1984/)).toBeVisible()
  })

  test('imprime les dossiers hérités', async ({ pageDossierClient, pageApplication }) => {
    for (const [id, nom] of [
      [GAGNON_ROY, 'Marie-Ève Gagnon-Roy'],
      [DAMOURS, "Jean-François D'Amours"],
      [LHEUREUX, "Élise L'Heureux"],
    ]) {
      await pageDossierClient.ouvrir(id)
      await expect(pageApplication.titre).toHaveText(nom)

      await pageDossierClient.imprimer()

      await expect(pageDossierClient.titreNotesImpression).toBeVisible()
      await expect(pageApplication.titre).toHaveText(nom)
    }
  })

  test('refuse le pronom absent sur son champ seulement', async ({ page, pageFormulaireClient }) => {
    await pageFormulaireClient.ouvrirModification(DAMOURS)
    await expect(pageFormulaireClient.courriel).toHaveValue('jf damours@exemple.ca')

    await pageFormulaireClient.enregistrer()

    await expect(pageFormulaireClient.pronom).toContainText(REQUIS)
    await expect(pageFormulaireClient.courriel).not.toHaveAccessibleDescription(/./)
    await expect(pageFormulaireClient.telephonePrincipal).not.toHaveAccessibleDescription(/./)
    await expect(pageFormulaireClient.codePostal).not.toHaveAccessibleDescription(/./)
    await expect(page).toHaveURL(`/clients/${DAMOURS}/edit`)
  })

  test('enregistre les valeurs libres telles quelles une fois le pronom choisi', async ({
    page,
    pageFormulaireClient,
    pageApplication,
    notification,
  }) => {
    for (const [id, nom, pronom] of [
      [GAGNON_ROY, 'Marie-Ève Gagnon-Roy', 'Elle'],
      [DAMOURS, "Jean-François D'Amours", 'Il'],
      [LHEUREUX, "Élise L'Heureux", 'Iel'],
    ]) {
      await pageFormulaireClient.ouvrirModification(id)
      await expect(pageFormulaireClient.prenom).toHaveValue(nom.split(' ')[0])
      await pageFormulaireClient.pronom.getByRole('radio', { name: pronom }).check()

      await pageFormulaireClient.enregistrer()

      await expect(notification.message).toHaveText('Modifications enregistrées')
      await expect(pageApplication.titre).toHaveText(nom)
      await expect(page).toHaveURL(new RegExp(`/clients/${id}/notes$`))
    }
  })

  test('vérifie le format d’une valeur modifiée', async ({ pageFormulaireClient }) => {
    await pageFormulaireClient.ouvrirModification(GAGNON_ROY)
    await expect(pageFormulaireClient.codePostal).toHaveValue('-')
    await pageFormulaireClient.pronom.getByRole('radio', { name: 'Elle' }).check()
    await pageFormulaireClient.codePostal.fill('--')

    await pageFormulaireClient.enregistrer()

    await expect(pageFormulaireClient.codePostal).toHaveAccessibleDescription('Code postal invalide (ex. : G1A 1A1)')
  })

  test('trouve les noms composés par la recherche', async ({ pageClients }) => {
    await pageClients.ouvrir()

    for (const [recherche, nom] of [
      ['Marie-Ève Gagnon-R', 'Marie-Ève Gagnon-Roy'],
      ["Jean-François D'A", "Jean-François D'Amours"],
      ["Élise L'", "Élise L'Heureux"],
    ]) {
      await pageClients.liste.rechercher(recherche)

      await expect(pageClients.liste.lignes).toHaveCount(1)
      await expect(pageClients.ligne(nom)).toBeVisible()
    }
  })

  test('exporte les dossiers hérités avec les participants actifs', async ({ pageClients }) => {
    await pageClients.ouvrir()

    const tableur = await lireTableur(await pageClients.exporter())

    expect(tableur.entete).toContain('Pronom')
    expect(tableur.nombreDeLignes).toBe(1 + 135)
  })
})
