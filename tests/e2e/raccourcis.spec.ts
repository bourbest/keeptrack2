import { expect, test } from './fixtures'

// Fictitious seed data (server/src/testing/seed/seed.ts, form-templates.ts, minor-cases.ts): three shortcuts, in this
// order, "Inscription" / "Registration" to "Inscription à une activité", "Rencontre" / "Meeting" to "Suivi de
// rencontre" and "Note rapide" / "Quick note" to "Note évolutive".
// 25 active templates, of which "Participant" refuses shortcuts; "Ancien questionnaire" and a namesake of "Bilan de
// participation" (legacy-templates.ts) are archived.
const INCONNU = '000000000000000000000000'
const MOT_DE_PASSE = 'ok'

test.describe('Liste des raccourcis', () => {
  test.beforeEach(async ({ pageRaccourcis, pageApplication }) => {
    await pageRaccourcis.ouvrir()
    await expect(pageApplication.titre).toHaveText('Raccourcis')
  })

  test('liste les raccourcis avec leurs libellés français et anglais', async ({ pageRaccourcis }) => {
    await expect(pageRaccourcis.liste.lignes).toHaveCount(3)
    await expect(pageRaccourcis.liste.lignes.first()).toContainText('InscriptionRegistration')
    await expect(pageRaccourcis.liste.lignes.nth(1)).toContainText('RencontreMeeting')
    await expect(pageRaccourcis.liste.lignes.last()).toContainText('Note rapideQuick note')
  })

  test('supprime le raccourci coché après confirmation et le retire de la saisie rapide', async ({
    pageRaccourcis,
    pageApplication,
    dialogueConfirmation,
    notification,
  }) => {
    await pageRaccourcis.cocher('Inscription')

    await pageRaccourcis.supprimer()
    await expect(dialogueConfirmation.dialogue).toContainText('Supprimer ce raccourci ?')
    await dialogueConfirmation.confirmer('Supprimer')

    await expect(notification.message).toHaveText('1 raccourci supprimé')
    await expect(pageRaccourcis.liste.lignes).toHaveCount(2)
    await expect(pageRaccourcis.ligne('Inscription')).toHaveCount(0)
    await pageApplication.navigation.ouvrir()
    await expect(pageApplication.navigation.section('Saisie rapide')).toBeVisible()
    await expect(pageApplication.navigation.lien('Inscription')).toBeHidden()
  })

  test('ne supprime rien si la suppression est annulée', async ({ pageRaccourcis, dialogueConfirmation }) => {
    await pageRaccourcis.cocher('Inscription')

    await pageRaccourcis.supprimer()
    await dialogueConfirmation.annuler()

    await expect(pageRaccourcis.liste.lignes).toHaveCount(3)
  })

  test('supprime tous les raccourcis et retire la section Saisie rapide du menu', async ({
    pageRaccourcis,
    pageApplication,
    dialogueConfirmation,
    notification,
  }) => {
    await pageRaccourcis.toutSelectionner()

    await pageRaccourcis.supprimer()
    await expect(dialogueConfirmation.dialogue).toContainText('Supprimer ces 3 raccourcis ?')
    await dialogueConfirmation.confirmer('Supprimer')

    await expect(notification.message).toHaveText('3 raccourcis supprimés')
    await expect(pageRaccourcis.etatVide).toBeVisible()
    await pageApplication.navigation.ouvrir()
    await expect(pageApplication.navigation.section('Administration')).toBeVisible()
    await expect(pageApplication.navigation.section('Saisie rapide')).toBeHidden()
  })
})

test.describe('Nouveau raccourci', () => {
  test.beforeEach(async ({ pageRaccourcis, pageApplication }) => {
    await pageRaccourcis.ouvrir()
    await expect(pageApplication.titre).toHaveText('Raccourcis')
    await pageRaccourcis.creerRaccourci()
    await expect(pageApplication.titre).toHaveText('Nouveau raccourci')
  })

  test('crée le raccourci et l’ajoute à la saisie rapide', async ({
    page,
    pageFormulaireRaccourci,
    pageRaccourcis,
    pageApplication,
  }) => {
    await pageFormulaireRaccourci.remplir('Zoothérapie', 'Zoo', 'Zoo therapy')

    await pageFormulaireRaccourci.enregistrer()

    await expect(page).toHaveURL('/form-shortcuts')
    await expect(pageRaccourcis.liste.lignes).toHaveCount(4)
    await expect(pageRaccourcis.ligne('Zoo')).toContainText('Zoo therapy')
    await pageApplication.navigation.allerA('Zoo')
    await expect(pageApplication.titre).toHaveText('Zoothérapie')
  })

  test('propose des libellés par défaut', async ({ pageFormulaireRaccourci }) => {
    await expect(pageFormulaireRaccourci.libelleFrancais).toHaveValue('Nouveau raccourci')
    await expect(pageFormulaireRaccourci.libelleAnglais).toHaveValue('New shortcut')
  })

  test('exige le modèle et les deux libellés', async ({ page, pageFormulaireRaccourci }) => {
    await pageFormulaireRaccourci.libelleFrancais.clear()
    await pageFormulaireRaccourci.libelleAnglais.fill('  ')

    await pageFormulaireRaccourci.enregistrer()

    await expect(pageFormulaireRaccourci.modele).toHaveAccessibleDescription('Ce champ est requis')
    await expect(pageFormulaireRaccourci.libelleFrancais).toHaveAccessibleDescription('Ce champ est requis')
    await expect(pageFormulaireRaccourci.libelleAnglais).toHaveAccessibleDescription('Ce champ est requis')
    await expect(page).toHaveURL('/form-shortcuts/new')
  })

  test('ne propose que les modèles actifs, acceptant un raccourci et sans raccourci', async ({
    pageFormulaireRaccourci,
  }) => {
    await pageFormulaireRaccourci.ouvrirListeModeles()

    await expect(pageFormulaireRaccourci.optionsModeles).toHaveCount(21)
    await expect(pageFormulaireRaccourci.optionModele('Bilan de participation')).toHaveCount(1)
    await expect(pageFormulaireRaccourci.optionModele('Note évolutive')).toHaveCount(0)
    await expect(pageFormulaireRaccourci.optionModele('Participant')).toHaveCount(0)
    await expect(pageFormulaireRaccourci.optionModele('Suivi de rencontre')).toHaveCount(0)
    await expect(pageFormulaireRaccourci.optionModele('Inscription à une activité')).toHaveCount(0)
    await expect(pageFormulaireRaccourci.optionModele('Ancien questionnaire')).toHaveCount(0)
  })

  test('demande confirmation avant d’abandonner la saisie', async ({
    page,
    pageFormulaireRaccourci,
    dialogueConfirmation,
    pageRaccourcis,
  }) => {
    await pageFormulaireRaccourci.libelleFrancais.fill('Zoo')

    await pageFormulaireRaccourci.annuler()
    await expect(dialogueConfirmation.dialogue).toContainText('Abandonner les modifications ?')
    await dialogueConfirmation.confirmer('Abandonner')

    await expect(page).toHaveURL('/form-shortcuts')
    await expect(pageRaccourcis.liste.lignes).toHaveCount(3)
  })
})

test.describe('Raccourci vers un modèle système', () => {
  test('propose la note évolutive une fois son raccourci supprimé et crée le raccourci', async ({
    page,
    pageRaccourcis,
    pageApplication,
    pageFormulaireRaccourci,
    dialogueConfirmation,
    notification,
  }) => {
    // The seed's "Note rapide" takes the evolution note: removed first, the system template is offered again.
    await pageRaccourcis.ouvrir()
    await expect(pageApplication.titre).toHaveText('Raccourcis')
    await pageRaccourcis.cocher('Note rapide')
    await pageRaccourcis.supprimer()
    await dialogueConfirmation.confirmer('Supprimer')
    await expect(notification.message).toHaveText('1 raccourci supprimé')
    await pageRaccourcis.creerRaccourci()
    await expect(pageApplication.titre).toHaveText('Nouveau raccourci')

    await pageFormulaireRaccourci.ouvrirListeModeles()
    await expect(pageFormulaireRaccourci.optionsModeles).toHaveCount(22)
    await expect(pageFormulaireRaccourci.optionModele('Note évolutive')).toBeVisible()
    await pageFormulaireRaccourci.optionModele('Note évolutive').click()
    await pageFormulaireRaccourci.libelleFrancais.fill('Note de suivi')
    await pageFormulaireRaccourci.libelleAnglais.fill('Follow-up note')
    await pageFormulaireRaccourci.enregistrer()

    await expect(page).toHaveURL('/form-shortcuts')
    await expect(pageRaccourcis.liste.lignes).toHaveCount(3)
    await pageRaccourcis.ouvrirRaccourci('Note de suivi')
    await expect(pageFormulaireRaccourci.modele).toHaveText('Note évolutive')
  })
})

test.describe('Modification d’un raccourci', () => {
  test.beforeEach(async ({ pageRaccourcis, pageApplication, pageFormulaireRaccourci }) => {
    await pageRaccourcis.ouvrir()
    await expect(pageApplication.titre).toHaveText('Raccourcis')
    await pageRaccourcis.ouvrirRaccourci('Rencontre')
    await expect(pageApplication.titre).toHaveText('Modifier le raccourci')
    await expect(pageFormulaireRaccourci.modele).toHaveText('Suivi de rencontre')
  })

  test('renomme le raccourci dans la liste et la saisie rapide', async ({
    page,
    pageFormulaireRaccourci,
    pageRaccourcis,
    pageApplication,
  }) => {
    await expect(pageFormulaireRaccourci.libelleAnglais).toHaveValue('Meeting')
    await pageFormulaireRaccourci.libelleFrancais.fill('Rencontre de suivi')

    await pageFormulaireRaccourci.enregistrer()

    await expect(page).toHaveURL('/form-shortcuts')
    await expect(pageRaccourcis.ligne('Rencontre de suivi')).toContainText('Meeting')
    await pageApplication.navigation.ouvrir()
    await expect(pageApplication.navigation.lien('Rencontre de suivi')).toBeVisible()
    await expect(pageApplication.navigation.lien('Rencontre')).toBeHidden()
  })

  test('dirige le raccourci vers un autre modèle', async ({ page, pageFormulaireRaccourci, pageApplication }) => {
    await pageFormulaireRaccourci.choisirModele('Zoothérapie')

    await pageFormulaireRaccourci.enregistrer()
    await expect(page).toHaveURL('/form-shortcuts')

    await pageApplication.navigation.allerA('Rencontre')
    await expect(pageApplication.titre).toHaveText('Zoothérapie')
  })
})

test.describe('Raccourci vers un modèle archivé', () => {
  test('garde le modèle archivé depuis et enregistre le raccourci', async ({
    page,
    pageModeles,
    pageApplication,
    pageRaccourcis,
    pageFormulaireRaccourci,
    dialogueConfirmation,
    notification,
  }) => {
    await pageModeles.ouvrir()
    await expect(pageApplication.titre).toHaveText('Modèles de formulaire')
    await pageModeles.cocher('Suivi de rencontre')
    await pageModeles.archiver()
    await dialogueConfirmation.confirmer('Archiver')
    await expect(notification.message).toHaveText('1 modèle archivé')
    await pageApplication.navigation.allerA('Raccourcis')
    await expect(pageApplication.titre).toHaveText('Raccourcis')
    await pageRaccourcis.ouvrirRaccourci('Rencontre')
    await expect(pageFormulaireRaccourci.modele).toHaveText('Suivi de rencontre')

    await pageFormulaireRaccourci.libelleFrancais.fill('Rencontre (ancien)')
    await pageFormulaireRaccourci.enregistrer()

    await expect(page).toHaveURL('/form-shortcuts')
    await expect(pageRaccourcis.ligne('Rencontre (ancien)')).toBeVisible()
  })
})

test.describe('Raccourci introuvable', () => {
  test('affiche une page introuvable pour un raccourci inexistant', async ({
    pageFormulaireRaccourci,
    pageApplication,
  }) => {
    await pageFormulaireRaccourci.ouvrir(INCONNU)

    await expect(pageApplication.titre).toHaveText('Page introuvable')
  })
})

test.describe('Raccourcis selon le compte', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test.beforeEach(async ({ pageConnexion, pageApplication }) => {
    await pageConnexion.ouvrir()
    await pageConnexion.seConnecter('intervenant', MOT_DE_PASSE)
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })

  test('garde la saisie rapide mais cache l’entrée Raccourcis sans le droit de gérer les formulaires', async ({
    pageApplication,
  }) => {
    await pageApplication.navigation.ouvrir()

    await expect(pageApplication.navigation.lien('Rencontre')).toBeVisible()
    await expect(pageApplication.navigation.lien('Raccourcis')).toBeHidden()
  })

  test('refuse la liste sans le droit de gérer les formulaires', async ({ pageRaccourcis, pageApplication }) => {
    await pageRaccourcis.ouvrir()

    await expect(pageApplication.titre).toHaveText('Accès refusé')
  })
})
