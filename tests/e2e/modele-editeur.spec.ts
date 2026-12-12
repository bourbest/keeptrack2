import { expect, test } from './fixtures'

// Fictitious seed templates (server/src/testing/seed/form-templates.ts). "Suivi de rencontre", in 5 sections: 1
// "Rencontre" (title) and a paragraph; 2 "Lieu" (list: Bureau, Domicile, Téléphone archived) and "Prochain suivi"; 3
// "Humeur", "Sujets abordés", "Urgent"; 4 "Durée (min)", "Accompagnateur", "Objectifs", "Suites" (4 columns); 5 "Compte
// rendu", an address and a table. Its quick entry shortcut is "Rencontre". "Zoothérapie": one optional "Observations"
// text area. "Participant" and "Note évolutive" are system templates.
const SUIVI_DE_RENCONTRE = '6a1f00000000000000000001'
const ZOOTHERAPIE = '6a1f00000000000000000119'
const PARTICIPANT = '5bf88f6c0eb2621ae8703175'
const NOTE_EVOLUTIVE = '5c68cc728942ac414cc80f58'
const INCONNU = '000000000000000000000000'

test.describe('Nouveau modèle', () => {
  test.beforeEach(async ({ pageEditeurModele }) => {
    await pageEditeurModele.ouvrirCreation()
    await expect(pageEditeurModele.nom).toHaveValue('Nouveau modèle de formulaire')
  })

  test('crée le modèle et l’ajoute à la liste', async ({
    page,
    pageEditeurModele,
    pageModeles,
    pageApplication,
    notification,
  }) => {
    await pageEditeurModele.renommer('Modèle fictif')
    await pageEditeurModele.ajouterControle('Texte court')
    await pageEditeurModele.remplirAttribut('Libellé français', 'Nom du parent')
    await pageEditeurModele.remplirAttribut('Libellé anglais', 'Parent name')

    await pageEditeurModele.enregistrer()

    await expect(notification.message).toHaveText('Modèle enregistré')
    await expect(pageApplication.titre).toHaveText('Modèles de formulaire')
    await expect(page).toHaveURL('/form-templates')
    await pageModeles.ouvrirModele('Modèle fictif')
    await expect(pageEditeurModele.champ('Texte court', 'Nom du parent')).toBeVisible()
  })

  test('exige le nom du modèle', async ({ page, pageEditeurModele }) => {
    await pageEditeurModele.renommer('')

    await pageEditeurModele.enregistrer()

    await expect(pageEditeurModele.nom).toHaveAccessibleDescription('Ce champ est requis')
    await expect(page).toHaveURL('/form-templates/new')
  })

  test('ajoute un contrôle de la palette à la fin de la section sélectionnée', async ({ pageEditeurModele }) => {
    await pageEditeurModele.ajouterSection()
    await pageEditeurModele.selectionnerSection(1)

    await pageEditeurModele.ajouterControle('Date')

    await expect(pageEditeurModele.champsDeLaSection(1)).toHaveCount(1)
    await expect(pageEditeurModele.champDeLaSection(1, 'Date', 'Nouveau champ')).toBeVisible()
    await expect(pageEditeurModele.champsDeLaSection(2)).toHaveCount(0)
    await expect(pageEditeurModele.titreAttributs).toHaveText('Date')
  })

  test('signale sur le champ et son onglet un libellé effacé', async ({ pageEditeurModele }) => {
    await pageEditeurModele.ajouterControle('Texte court')

    await pageEditeurModele.remplirAttribut('Libellé anglais', '')

    await expect(pageEditeurModele.attribut('Libellé anglais')).toHaveAccessibleDescription('Ce champ est requis')
    await expect(pageEditeurModele.champ('Texte court', 'Nouveau champ')).toHaveAttribute('aria-invalid', 'true')
    await expect(pageEditeurModele.onglet('Champs')).toHaveAccessibleName(/Contient des erreurs/)
  })

  test('sélectionne le premier champ en erreur à l’enregistrement', async ({ pageEditeurModele }) => {
    await pageEditeurModele.ajouterControle('Texte court')
    await pageEditeurModele.remplirAttribut('Libellé anglais', '')
    await pageEditeurModele.ajouterControle('Case à cocher')
    await expect(pageEditeurModele.titreAttributs).toHaveText('Case à cocher')

    await pageEditeurModele.enregistrer()

    await expect(pageEditeurModele.titreAttributs).toHaveText('Texte court')
    await expect(pageEditeurModele.attribut('Libellé anglais')).toHaveAccessibleDescription('Ce champ est requis')
  })

  test('ouvre les propriétés quand le libellé de la date du document manque', async ({ pageEditeurModele }) => {
    await pageEditeurModele.allerAOnglet('Propriétés')
    await pageEditeurModele.remplirAttribut('Libellé français', '')
    await pageEditeurModele.allerAOnglet('Champs')

    await pageEditeurModele.enregistrer()

    await expect(pageEditeurModele.onglet('Propriétés')).toHaveAttribute('aria-selected', 'true')
    await expect(pageEditeurModele.attribut('Libellé français')).toHaveAccessibleDescription('Ce champ est requis')
  })

  test('refuse deux options au même libellé français', async ({ pageEditeurModele }) => {
    await pageEditeurModele.ajouterControle('Liste déroulante')

    await pageEditeurModele.remplirOption(2, 'Libellé français', 'Pommes')

    await expect(pageEditeurModele.champOption(2, 'Libellé français')).toHaveAccessibleDescription(
      'Libellé français en double',
    )
  })

  test('refuse une date maximum antérieure à la date minimum', async ({ pageEditeurModele }) => {
    await pageEditeurModele.ajouterControle('Date')

    await pageEditeurModele.saisirDateAttribut('Date minimum', '2026-06-01')
    await pageEditeurModele.saisirDateAttribut('Date maximum', '2026-01-01')

    await expect(pageEditeurModele.groupe('Date maximum')).toHaveAccessibleDescription('Doit suivre la date minimum')
  })

  test('refuse une longueur maximum au-delà de 4096 caractères', async ({ pageEditeurModele }) => {
    await pageEditeurModele.ajouterControle('Texte court')

    await pageEditeurModele.remplirNombreAttribut('Longueur maximum', '5000')

    await expect(pageEditeurModele.nombreAttribut('Longueur maximum')).toHaveAccessibleDescription(
      'Doit être au plus 4096',
    )
  })
})

test.describe('Modèle existant', () => {
  test.beforeEach(async ({ pageEditeurModele }) => {
    await pageEditeurModele.ouvrir(SUIVI_DE_RENCONTRE)
    await expect(pageEditeurModele.nom).toHaveValue('Suivi de rencontre')
  })

  test('monte un champ dans sa section', async ({ pageEditeurModele }) => {
    await pageEditeurModele.agirSurChamp('Accompagnateur', 'Monter')

    await expect(pageEditeurModele.champsDeLaSection(4)).toHaveCount(4)
    await expect(pageEditeurModele.champsDeLaSection(4)).toContainText([
      'Accompagnateur',
      'Durée (min)',
      'Objectifs',
      'Suites',
    ])
  })

  test('déplace un champ à la fin d’une autre section', async ({ pageEditeurModele }) => {
    await pageEditeurModele.agirSurChamp('Urgent', 'Déplacer vers la section 1')

    await expect(pageEditeurModele.champsDeLaSection(1)).toHaveCount(3)
    await expect(pageEditeurModele.champsDeLaSection(1).last()).toContainText('Urgent')
    await expect(pageEditeurModele.champsDeLaSection(3)).toHaveCount(2)
  })

  test('supprime un champ', async ({ pageEditeurModele }) => {
    await pageEditeurModele.agirSurChamp('Suites', 'Supprimer')

    await expect(pageEditeurModele.champsDeLaSection(4)).toHaveCount(3)
    await expect(pageEditeurModele.champ('Zone de texte', 'Suites')).toHaveCount(0)
  })

  test('descend une section', async ({ pageEditeurModele }) => {
    await pageEditeurModele.descendreSection(1)

    await expect(pageEditeurModele.section(1)).toContainText('Lieu')
    await expect(pageEditeurModele.section(2)).toContainText('Rencontre')
  })

  test('supprime une section et ses champs', async ({ pageEditeurModele }) => {
    await pageEditeurModele.supprimerSection(5)

    await expect(pageEditeurModele.section(5)).toHaveCount(0)
    await expect(pageEditeurModele.champ('Texte riche', 'Compte rendu')).toHaveCount(0)
  })

  test('change le nombre de colonnes d’une section', async ({ pageEditeurModele }) => {
    await pageEditeurModele.selectionnerSection(1)

    await pageEditeurModele.choisirAttribut('Nombre de colonnes', '2')

    await expect(pageEditeurModele.section(1)).toHaveAccessibleName('Section 1 · 2 colonnes')
  })

  test('masque les options archivées d’une liste et les affiche sur demande', async ({ pageEditeurModele }) => {
    await pageEditeurModele.selectionnerChamp('Liste déroulante', 'Lieu')
    await expect(pageEditeurModele.champOption(2, 'Libellé français')).toHaveValue('Domicile')
    await expect(pageEditeurModele.option(3)).toHaveCount(0)

    await pageEditeurModele.afficherOptionsArchivees()

    await expect(pageEditeurModele.champOption(3, 'Libellé français')).toHaveValue('Téléphone')
    await expect(pageEditeurModele.caseOption(3, 'Archivé')).toBeChecked()
  })

  test('enregistre une modification et la reporte sur les nouveaux documents', async ({
    pageEditeurModele,
    pageApplication,
    pageDocument,
    notification,
  }) => {
    await pageEditeurModele.selectionnerChamp('Texte court', 'Accompagnateur')
    await pageEditeurModele.remplirAttribut('Libellé français', 'Bénévole accompagnant')

    await pageEditeurModele.enregistrer()
    await expect(notification.message).toHaveText('Modèle enregistré')
    await expect(pageApplication.titre).toHaveText('Modèles de formulaire')
    await pageApplication.navigation.allerA('Rencontre')

    await expect(pageApplication.titre).toHaveText('Suivi de rencontre')
    await expect(pageDocument.champ('Bénévole accompagnant')).toBeVisible()
    await expect(pageDocument.champ('Accompagnateur')).toHaveCount(0)
  })

  test('enregistre les propriétés du modèle', async ({ pageEditeurModele, pageModeles, pageApplication }) => {
    await pageEditeurModele.allerAOnglet('Propriétés')
    await pageEditeurModele.choisirPropriete('Lien avec un dossier participant', 'Aucun')

    await pageEditeurModele.enregistrer()
    await expect(pageApplication.titre).toHaveText('Modèles de formulaire')
    await pageModeles.ouvrirModele('Suivi de rencontre')
    await pageEditeurModele.allerAOnglet('Propriétés')

    await expect(pageEditeurModele.boutonRadio('Lien avec un dossier participant', 'Aucun')).toBeChecked()
  })

  test('abandonne les modifications après confirmation', async ({
    pageEditeurModele,
    pageModeles,
    pageApplication,
    dialogueConfirmation,
  }) => {
    await pageEditeurModele.renommer('Nom fictif')

    await pageEditeurModele.retourner()
    await expect(dialogueConfirmation.dialogue).toContainText('Abandonner les modifications ?')
    await dialogueConfirmation.confirmer('Abandonner')

    await expect(pageApplication.titre).toHaveText('Modèles de formulaire')
    await expect(pageModeles.ligne('Suivi de rencontre')).toBeVisible()
    await expect(pageModeles.ligne('Nom fictif')).toHaveCount(0)
  })
})

test.describe('Aperçu du modèle', () => {
  test('propose dans l’aperçu une option ajoutée à une liste', async ({ pageEditeurModele, pageDocument }) => {
    await pageEditeurModele.ouvrir(SUIVI_DE_RENCONTRE)
    await pageEditeurModele.selectionnerChamp('Liste déroulante', 'Lieu')
    await pageEditeurModele.ajouterOption()
    await pageEditeurModele.remplirOption(4, 'Libellé français', 'Parc')

    await pageEditeurModele.allerAOnglet('Aperçu')
    await pageDocument.liste('Lieu').click()

    await expect(pageDocument.option('Parc')).toBeVisible()
    await expect(pageDocument.option('Téléphone')).toHaveCount(0)
  })

  test('exige dans l’aperçu un champ rendu requis', async ({ pageEditeurModele, pageDocument }) => {
    await pageEditeurModele.ouvrir(SUIVI_DE_RENCONTRE)
    await pageEditeurModele.selectionnerChamp('Texte court', 'Accompagnateur')
    await pageEditeurModele.cocherAttribut('Requis')
    await pageEditeurModele.allerAOnglet('Aperçu')

    await pageEditeurModele.valider()

    await expect(pageDocument.champ('Accompagnateur')).toHaveAccessibleDescription('Ce champ est requis')
  })

  test('affiche les valeurs soumises sans rien enregistrer', async ({ pageEditeurModele, pageDocument }) => {
    await pageEditeurModele.ouvrir(ZOOTHERAPIE)
    await pageEditeurModele.allerAOnglet('Aperçu')
    await pageDocument.remplir('Observations', 'Observation fictive')

    await pageEditeurModele.valider()

    await expect(pageEditeurModele.consultation).toContainText('Observation fictive')
  })
})

test.describe('Modèle système', () => {
  test('verrouille le lien client, les brouillons et la date du document', async ({ pageEditeurModele }) => {
    await pageEditeurModele.ouvrir(NOTE_EVOLUTIVE)

    await pageEditeurModele.allerAOnglet('Propriétés')

    await expect(pageEditeurModele.avisModeleSysteme).toBeVisible()
    await expect(pageEditeurModele.boutonRadio('Lien avec un dossier participant', 'Aucun')).toBeDisabled()
    await expect(pageEditeurModele.caseAttribut('Peut être marqué « À compléter »')).toBeDisabled()
    await expect(pageEditeurModele.boutonRadio('Date du document', 'Date saisie')).toBeDisabled()
  })

  test('ne permet ni de déplacer ni de supprimer un champ système', async ({ pageEditeurModele }) => {
    await pageEditeurModele.ouvrir(PARTICIPANT)

    await expect(pageEditeurModele.verrouChamp('Texte court', 'Prénom')).toBeVisible()
    await expect(pageEditeurModele.boutonActionsChamp('Prénom')).toHaveCount(0)
    await expect(pageEditeurModele.boutonSupprimerSection(2)).toBeDisabled()
  })
})

test.describe('Modèle introuvable', () => {
  test('indique que le modèle n’existe pas', async ({ pageEditeurModele, pageApplication }) => {
    await pageEditeurModele.ouvrir(INCONNU)

    await expect(pageApplication.titre).toHaveText('Page introuvable')
  })
})
