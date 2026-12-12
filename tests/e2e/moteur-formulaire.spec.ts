import { expect, test } from './fixtures'
import type { PageBancMoteurFormulaire } from './pages/PageBancMoteurFormulaire'

// Fictitious seed templates (server/src/testing/seed/form-templates.ts). "Suivi de rencontre" allows drafts and holds
// every control type: title "Rencontre" (level 1); "Lieu" (list, required), "Prochain suivi" (date, today by default,
// 2020 to 2030); "Humeur" (radio buttons, required), "Sujets abordés" (checkboxes), "Urgent"; "Durée (min)" (required,
// 5 characters), "Accompagnateur" (English "Companion"); "Compte rendu" (rich text, required), "Adresse de la
// rencontre" and the table "Présences" (column Lundi heads the line labels, cells Mardi and archived Mercredi; lines
// Matin, Après-midi, archived Soir). "Participant" (the client file) has a required address. The bench only exists in
// dev builds.
const SUIVI_DE_RENCONTRE = '6a1f00000000000000000001'
const TITRE_BANC = "Banc d'essai du moteur de formulaires"

/** Today as `AAAA-MM-JJ`, in the browser's time zone (the same machine). */
const aujourdhui = () => {
  const date = new Date()
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
}

const remplirLesChampsRequis = async ({ champs }: PageBancMoteurFormulaire) => {
  await champs.choisirDansListe('Lieu', 'Bureau')
  await champs.choisirOption('Humeur', 'Moyenne')
  await champs.remplir('Durée (min)', '45')
  await champs.remplir('Compte rendu', 'Compte rendu fictif.')
}

test.describe('Banc d’essai du moteur de formulaires', () => {
  test.beforeEach(async ({ pageBancMoteurFormulaire, pageApplication }) => {
    await pageBancMoteurFormulaire.ouvrir(SUIVI_DE_RENCONTRE)
    await expect(pageApplication.titre).toHaveText(new RegExp(`^(${TITRE_BANC}|Page introuvable)$`))
    test.skip(
      (await pageApplication.titre.textContent()) !== TITRE_BANC,
      'Le banc d’essai n’existe que dans les builds de développement',
    )
    await expect(pageBancMoteurFormulaire.modele).toHaveText('Suivi de rencontre')
  })

  test('affiche en lecture seule les valeurs soumises de chaque type de champ', async ({
    pageBancMoteurFormulaire,
  }) => {
    const { champs } = pageBancMoteurFormulaire
    await remplirLesChampsRequis(pageBancMoteurFormulaire)
    await champs.cocher('Emploi')
    await champs.cocher('Santé')
    await champs.saisirDate('Prochain suivi', '2026-03-15')
    await champs.remplir('Numéro', '12')
    await champs.remplir('Rue', 'rue Fictive')
    await champs.remplir('App.', '3')
    await champs.remplir('Ville', 'Québec')
    await champs.remplir('Code postal', 'G1A 1A1')
    await champs.remplir('Matin — Mardi', 'Présence fictive')

    await pageBancMoteurFormulaire.valider()

    const { valeursSoumises } = pageBancMoteurFormulaire
    await expect(valeursSoumises).toContainText('Bureau')
    await expect(valeursSoumises).toContainText('Moyenne')
    await expect(valeursSoumises).toContainText('Emploi, Santé')
    await expect(valeursSoumises).toContainText('15 mars 2026')
    await expect(valeursSoumises).toContainText('Compte rendu fictif.')
    await expect(valeursSoumises).toContainText('12 rue Fictive, app. 3')
    await expect(valeursSoumises).toContainText('Québec, G1A 1A1')
    await expect(valeursSoumises).toContainText('Présence fictive')
  })

  test('place les titres du modèle sous le titre des valeurs soumises', async ({ pageBancMoteurFormulaire }) => {
    await remplirLesChampsRequis(pageBancMoteurFormulaire)

    await pageBancMoteurFormulaire.valider()

    await expect(pageBancMoteurFormulaire.titreDuModele('Rencontre', 4)).toBeVisible()
  })

  test('n’affiche comme titres que ceux du modèle, les libellés des valeurs n’en sont pas', async ({
    pageBancMoteurFormulaire,
  }) => {
    await remplirLesChampsRequis(pageBancMoteurFormulaire)

    await pageBancMoteurFormulaire.valider()

    await expect(pageBancMoteurFormulaire.titresValeursSoumises).toHaveText([
      'Valeurs soumises · À compléter',
      'Rencontre',
    ])
    await expect(pageBancMoteurFormulaire.tableauValeursSoumises('Présences')).toBeVisible()
  })

  test('soumet en brouillon par défaut un modèle qui permet les brouillons', async ({ pageBancMoteurFormulaire }) => {
    await expect(pageBancMoteurFormulaire.statut).toHaveText('À compléter')
    await remplirLesChampsRequis(pageBancMoteurFormulaire)

    await pageBancMoteurFormulaire.valider()

    await expect(pageBancMoteurFormulaire.titreValeursSoumises).toHaveText('Valeurs soumises · À compléter')
  })

  test('préremplit avec le jour même une date qui le demande', async ({ pageBancMoteurFormulaire }) => {
    await expect(pageBancMoteurFormulaire.champs.groupe('Prochain suivi')).toHaveText(new RegExp(`^${aujourdhui()}`))
  })

  test('signale le choix requis d’une liste et de boutons radio', async ({ pageBancMoteurFormulaire }) => {
    const { champs } = pageBancMoteurFormulaire

    await pageBancMoteurFormulaire.valider()

    await expect(champs.liste('Lieu')).toHaveAccessibleDescription('Ce champ est requis')
    await expect(champs.groupe('Humeur')).toContainText('Ce champ est requis')
    await expect(pageBancMoteurFormulaire.aucuneSoumission).toBeVisible()
  })

  test('refuse une date incomplète', async ({ pageBancMoteurFormulaire }) => {
    const { champs } = pageBancMoteurFormulaire
    await remplirLesChampsRequis(pageBancMoteurFormulaire)
    await champs.viderPartieDeDate('Prochain suivi', 'Mois')

    await pageBancMoteurFormulaire.valider()

    await expect(champs.groupe('Prochain suivi')).toHaveAccessibleDescription('Valeur invalide')
    await expect(pageBancMoteurFormulaire.aucuneSoumission).toBeVisible()
  })

  test('limite la saisie à la longueur maximum du champ', async ({ pageBancMoteurFormulaire }) => {
    const { champs } = pageBancMoteurFormulaire

    await champs.remplir('Durée (min)', '1234567')

    await expect(champs.champ('Durée (min)')).toHaveValue('12345')
  })

  test('masque les lignes et les colonnes archivées d’un tableau', async ({ pageBancMoteurFormulaire }) => {
    const { champs } = pageBancMoteurFormulaire

    await expect(champs.champ('Après-midi — Mardi')).toBeVisible()
    await expect(champs.champ('Soir — Mardi')).toHaveCount(0)
    await expect(champs.champ('Matin — Mercredi')).toHaveCount(0)
  })

  test('exige chaque partie d’une adresse requise sauf l’appartement', async ({ pageBancMoteurFormulaire }) => {
    const { champs } = pageBancMoteurFormulaire
    await pageBancMoteurFormulaire.choisirModele('Participant')
    await expect(pageBancMoteurFormulaire.modele).toHaveText('Participant')

    await pageBancMoteurFormulaire.valider()

    for (const partie of ['Numéro', 'Rue', 'Ville', 'Code postal'])
      await expect(champs.champ(partie)).toHaveAccessibleDescription('Ce champ est requis')
    await expect(champs.champ('App.')).toHaveAccessibleDescription('')
  })

  test('affiche les libellés du modèle dans la langue choisie sans perdre la saisie', async ({
    pageBancMoteurFormulaire,
    pageApplication,
  }) => {
    const { champs } = pageBancMoteurFormulaire
    await champs.remplir('Accompagnateur', 'Accompagnateur fictif')

    await pageApplication.changerDeLangue()

    await expect(champs.champ('Companion')).toHaveValue('Accompagnateur fictif')
    await expect(champs.groupe('Mood')).toBeVisible()
    await expect(champs.champ('Accompagnateur')).toHaveCount(0)
  })

  test('repart d’un formulaire vide sans valeurs soumises en changeant de modèle', async ({
    pageBancMoteurFormulaire,
  }) => {
    const { champs } = pageBancMoteurFormulaire
    await remplirLesChampsRequis(pageBancMoteurFormulaire)
    await pageBancMoteurFormulaire.valider()
    await expect(pageBancMoteurFormulaire.valeursSoumises).toBeVisible()

    await pageBancMoteurFormulaire.choisirModele('Inscription à une activité')

    await expect(champs.champ('Nombre de personnes')).toHaveValue('')
    await expect(champs.champ('Durée (min)')).toHaveCount(0)
    await expect(pageBancMoteurFormulaire.statut).toHaveCount(0)
    await expect(pageBancMoteurFormulaire.aucuneSoumission).toBeVisible()
  })
})
