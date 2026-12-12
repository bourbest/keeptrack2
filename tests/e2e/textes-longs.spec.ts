import type { Locator } from '@playwright/test'
import { expect, test } from './fixtures'

// Fictitious seed data (server/src/testing/seed/long-texts.ts): long texts as the old app stored them, on Jeannot
// Legrand's file, by admin. A "Suivi de rencontre" whose "Objectifs" and "Suites" span several lines (blank ones
// included) and whose "Compte rendu" is about 4800 characters of Quill HTML (19 paragraphs "Point N." with a tab before
// and one inside, bold, italic, underline, two spaces in a row; empty lines; last paragraph "Prochaine rencontre à
// planifier."), and a "Bilan de participation" whose "Question 1" is one line of 255 characters.
const LEGRAND = '024f06fc40aefec73519c816'
const RENCONTRE = '6a1f0000000000000000d001'
const BILAN = '6a1f0000000000000000d002'
const QUESTION_LONGUE =
  'Il participe aux ateliers du mardi et du jeudi depuis le printemps, aide à la préparation du repas collectif, ' +
  'souhaite s’inscrire au groupe de marche du samedi et demande un accompagnement pour les démarches au centre ' +
  'local d’emploi en septembre prochain.'
/** "Suites": a line break, then a blank line. */
const SUITES = /relevés\.\nPrendre rendez-vous à la clinique pour le suivi prévu\.\n\nAccompagner le participant/
/** "Objectifs": a line break, then a blank line. */
const OBJECTIFS =
  /^Stabiliser le logement d’ici l’automne\.\nReprendre contact avec la famille, à son rythme\.\n\nMoyen/
const PARAGRAPHES = 19
/** The text of the paragraph "Point 1.": its tabs and its two spaces in a row. */
const PREMIER_POINT =
  '\tPoint 1. Le participant décrit sa semaine  et les démarches faites depuis la dernière rencontre ; il souhaite ' +
  'poursuivre l’atelier du mardi et revoir son budget avec l’intervenante.\tÀ suivre.'

/** The formatting of the "Compte rendu" inside `racine`: the bold leads, italics and underlines of its paragraphs. */
const miseEnForme = (racine: Locator) => ({
  gras: racine.locator('strong', { hasText: /^Point \d+\.$/ }),
  italique: racine.locator('em', { hasText: 'il souhaite poursuivre' }),
  souligne: racine.locator('u', { hasText: 'revoir son budget' }),
  premierPoint: racine.locator('p').filter({ has: racine.page().locator('strong', { hasText: /^Point 1\.$/ }) }),
})

test.describe('Textes longs', () => {
  test('s’impriment avec leurs sauts de ligne et leur mise en forme', async ({
    page,
    pageDossierClient,
    pageApplication,
  }) => {
    await pageDossierClient.ouvrir(LEGRAND)
    await expect(pageApplication.titre).toHaveText('Jeannot Legrand')

    await pageDossierClient.imprimer()

    const principal = page.getByRole('main')
    await expect(principal.getByText(/^Appeler le propriétaire/)).toHaveText(SUITES, { useInnerText: true })
    await expect(principal.getByText(/^Stabiliser le logement/)).toHaveText(OBJECTIFS, { useInnerText: true })
    await expect(principal.getByText(QUESTION_LONGUE, { exact: true })).toBeVisible()
    const { gras, italique, souligne } = miseEnForme(principal)
    await expect(gras).toHaveCount(PARAGRAPHES)
    await expect(italique).toHaveCount(PARAGRAPHES)
    await expect(souligne).toHaveCount(PARAGRAPHES)
  })

  test('s’ouvrent dans le formulaire entiers, sauts de ligne, mise en forme et tabulations compris', async ({
    pageDocument,
    pageApplication,
  }) => {
    await pageDocument.ouvrir(RENCONTRE)

    await expect(pageApplication.titre).toHaveText('Suivi de rencontre')
    await expect(pageDocument.champ('Suites')).toHaveValue(SUITES)
    await expect(pageDocument.champ('Objectifs')).toHaveValue(OBJECTIFS)
    const { gras, italique, souligne, premierPoint } = miseEnForme(pageDocument.champ('Compte rendu'))
    await expect(gras).toHaveCount(PARAGRAPHES)
    await expect(italique).toHaveCount(PARAGRAPHES)
    await expect(souligne).toHaveCount(PARAGRAPHES)
    await expect(premierPoint).toHaveJSProperty('textContent', PREMIER_POINT)
  })

  test('ouvre la question de 255 caractères entière', async ({ pageDocument, pageApplication }) => {
    await pageDocument.ouvrir(BILAN)

    await expect(pageApplication.titre).toHaveText('Bilan de participation')
    await expect(pageDocument.champ('Question 1')).toHaveValue(QUESTION_LONGUE)
  })

  test('garde la mise en forme et les tabulations du texte riche modifié puis enregistré', async ({
    page,
    pageDocument,
    pageApplication,
    notification,
  }) => {
    await pageDocument.ouvrir(RENCONTRE)
    await expect(pageApplication.titre).toHaveText('Suivi de rencontre')

    await pageDocument.ajouterALaFin('Compte rendu', ' Fin.')
    await pageDocument.enregistrer()

    await expect(notification.message).toHaveText('Modifications enregistrées')
    await expect(page).toHaveURL(`/clients/${LEGRAND}/documents`)
    await pageDocument.ouvrir(RENCONTRE)
    const compteRendu = pageDocument.champ('Compte rendu')
    await expect(compteRendu.getByText('Prochaine rencontre à planifier. Fin.', { exact: true })).toBeVisible()
    const { gras, italique, souligne, premierPoint } = miseEnForme(compteRendu)
    await expect(gras).toHaveCount(PARAGRAPHES)
    await expect(italique).toHaveCount(PARAGRAPHES)
    await expect(souligne).toHaveCount(PARAGRAPHES)
    await expect(premierPoint).toHaveJSProperty('textContent', PREMIER_POINT)
    await expect(pageDocument.champ('Suites')).toHaveValue(SUITES)
  })
})
