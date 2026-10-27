import { expect, test } from './fixtures'

// Fictitious seed data (src/api/mock/seed/seed.ts, form-templates.ts). Maurice Aubert's file: notes by Alex Gagnon
// (draft), Administrateur admin (draft), Camille Tremblay (completed), and one "Suivi de rencontre" by admin whose
// "Durée (min)" exceeds the template's 5 characters. Saisie (no client files) has a "Suivi de rencontre" draft on
// Irina Clement's file.
const MAURICE = 'f95d34b8eb792ef6ea6dead8'
const SUIVI_DE_RENCONTRE_MAURICE = '134c45434cd97b2bc9e29b7d'
const NOTE_CAMILLE_MAURICE = '8b39ee7f0505b6ad3f5ee008' // Completed, 113 minutes.
const NOTE_DOSSIER_BLOQUE = '85341ed0883881b4fb51cbf7' // On Anceline Lopez's file, blocked for intervenant.
const INCONNU = '000000000000000000000000'
const MOT_DE_PASSE = 'ok'

test.describe('Nouvelle note d’évolution', () => {
  test.beforeEach(async ({ pageDossierClient, pageApplication }) => {
    await pageDossierClient.ouvrir(MAURICE)
    await expect(pageApplication.titre).toHaveText('Maurice Aubert')
    await pageDossierClient.notes.creerNote()
    await expect(pageApplication.titre).toHaveText('Note évolutive')
  })

  test('enregistre la note en brouillon et l’ajoute au dossier', async ({
    page,
    pageDocument,
    pageDossierClient,
    notification,
  }) => {
    await pageDocument.remplir('Durée', '45')
    await pageDocument.remplir('Note', 'Rencontre fictive de suivi.')

    await pageDocument.enregistrer()

    await expect(notification.message).toHaveText('Modifications enregistrées')
    await expect(page).toHaveURL(`/clients/${MAURICE}/notes`)
    await expect(pageDossierClient.notes.notes).toHaveCount(4)
    await expect(pageDossierClient.notes.note('Rencontre fictive de suivi.')).toContainText('Brouillon')
  })

  test('exige les champs obligatoires du modèle', async ({ page, pageDocument }) => {
    await pageDocument.enregistrer()

    await expect(pageDocument.champ('Durée')).toHaveAccessibleDescription('Ce champ est requis')
    await expect(pageDocument.champ('Note')).toHaveAccessibleDescription('Ce champ est requis')
    await expect(page).toHaveURL(/\/documents\/new\//)
  })

  test('exige la date de l’échange', async ({ pageDocument }) => {
    await pageDocument.effacerDate("Date de l'échange")

    await pageDocument.enregistrer()

    await expect(pageDocument.groupe("Date de l'échange")).toHaveAccessibleDescription('Ce champ est requis')
  })
})

test.describe('Nouveau document à tous les types de champs', () => {
  test.beforeEach(async ({ pageDossierClient, pageApplication }) => {
    await pageDossierClient.ouvrir(MAURICE)
    await expect(pageApplication.titre).toHaveText('Maurice Aubert')
    await pageDossierClient.allerAOnglet('Documents')
    await pageDossierClient.documents.creerDocument('Suivi de rencontre')
    await expect(pageApplication.titre).toHaveText('Suivi de rencontre')
  })

  test('enregistre un document complété et l’ajoute aux documents du dossier', async ({
    page,
    pageDocument,
    pageDossierClient,
    notification,
  }) => {
    await pageDocument.choisirDansListe('Lieu', 'Bureau')
    await pageDocument.choisirOption('Humeur', 'Moyenne')
    await pageDocument.cocher('Emploi')
    await pageDocument.cocher('Urgent')
    await pageDocument.remplir('Durée (min)', '45')
    await pageDocument.remplir('Compte rendu', 'Compte rendu fictif.')
    await pageDocument.remplir('Matin — Mardi', 'x')
    await pageDocument.choisirStatut('Complété')

    await pageDocument.enregistrer()

    await expect(notification.message).toHaveText('Modifications enregistrées')
    await expect(page).toHaveURL(`/clients/${MAURICE}/documents`)
    await expect(pageDossierClient.documents.liste.lignes).toHaveCount(2)
    await expect(pageDossierClient.documents.liste.tableau).not.toContainText('Brouillon')
  })

  test('ne propose pas les choix archivés du modèle', async ({ pageDocument }) => {
    await pageDocument.liste('Lieu').click()

    await expect(pageDocument.option('Bureau')).toBeVisible()
    await expect(pageDocument.option('Domicile')).toBeVisible()
    await expect(pageDocument.option('Téléphone')).toHaveCount(0)
  })

  test('refuse un code postal invalide', async ({ pageDocument }) => {
    await pageDocument.remplir('Code postal', 'ABC')

    await pageDocument.enregistrer()

    await expect(pageDocument.champ('Code postal')).toHaveAccessibleDescription('Code postal invalide (ex. : G1A 1A1)')
  })

  test('refuse une date antérieure à la borne du modèle', async ({ pageDocument }) => {
    await pageDocument.saisirDate('Prochain suivi', '2019-01-01')

    await pageDocument.enregistrer()

    await expect(pageDocument.groupe('Prochain suivi')).toHaveAccessibleDescription('Date trop ancienne')
  })
})

test.describe('Document existant', () => {
  test.beforeEach(async ({ pageDocument, pageApplication }) => {
    await pageDocument.ouvrir(SUIVI_DE_RENCONTRE_MAURICE)
    await expect(pageApplication.titre).toHaveText('Suivi de rencontre')
  })

  test('affiche les valeurs enregistrées', async ({ pageDocument }) => {
    await expect(pageDocument.liste('Lieu')).toHaveText('Domicile')
    await expect(pageDocument.boutonRadio('Humeur', 'Bonne')).toBeChecked()
    await expect(pageDocument.caseACocher('Santé')).toBeChecked()
    await expect(pageDocument.champ('Accompagnateur')).toHaveValue('modi nostrum')
    await expect(pageDocument.champ('Ville')).toHaveValue('Lévis')
  })

  test('signale une valeur plus longue que le modèle ne le permet', async ({ page, pageDocument }) => {
    await pageDocument.enregistrer()

    await expect(pageDocument.champ('Durée (min)')).toHaveAccessibleDescription('5 caractères maximum')
    await expect(page).toHaveURL(`/documents/${SUIVI_DE_RENCONTRE_MAURICE}`)
  })

  test('enregistre les modifications et revient aux documents du dossier', async ({
    page,
    pageDocument,
    pageDossierClient,
    pageApplication,
    notification,
  }) => {
    await pageDocument.remplir('Durée (min)', '45')
    await pageDocument.remplir('Accompagnateur', 'Accompagnateur fictif')

    await pageDocument.enregistrer()

    await expect(notification.message).toHaveText('Modifications enregistrées')
    await expect(page).toHaveURL(`/clients/${MAURICE}/documents`)
    await pageDossierClient.documents.ouvrirDocument('Suivi de rencontre')
    await expect(pageApplication.titre).toHaveText('Suivi de rencontre')
    await expect(pageDocument.champ('Accompagnateur')).toHaveValue('Accompagnateur fictif')
  })

  test('ouvre le dossier du client depuis l’en-tête', async ({ page, pageDocument, pageApplication }) => {
    await pageDocument.ouvrirDossierClient('Maurice Aubert')

    await expect(pageApplication.titre).toHaveText('Maurice Aubert')
    await expect(page).toHaveURL(new RegExp(`/clients/${MAURICE}`))
  })

  test('demande confirmation avant de quitter avec des modifications', async ({
    page,
    pageDocument,
    pageApplication,
    dialogueConfirmation,
  }) => {
    await pageDocument.remplir('Accompagnateur', 'Accompagnateur fictif')

    await pageApplication.allerALAccueil()
    await expect(dialogueConfirmation.dialogue).toContainText('Abandonner les modifications ?')
    await dialogueConfirmation.annuler()

    await expect(page).toHaveURL(`/documents/${SUIVI_DE_RENCONTRE_MAURICE}`)
    await expect(pageDocument.champ('Accompagnateur')).toHaveValue('Accompagnateur fictif')
  })

  test('abandonne les modifications après confirmation', async ({
    page,
    pageDocument,
    pageApplication,
    dialogueConfirmation,
  }) => {
    await pageDocument.remplir('Accompagnateur', 'Accompagnateur fictif')

    await pageApplication.allerALAccueil()
    await dialogueConfirmation.confirmer('Abandonner')
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
    await page.goBack()

    await expect(pageApplication.titre).toHaveText('Suivi de rencontre')
    await expect(pageDocument.champ('Accompagnateur')).toHaveValue('modi nostrum')
  })
})

test.describe('Note complétée d’un autre auteur', () => {
  test.beforeEach(async ({ pageDocument, pageApplication }) => {
    await pageDocument.ouvrir(NOTE_CAMILLE_MAURICE)
    await expect(pageApplication.titre).toHaveText('Note évolutive')
  })

  test('s’affiche en lecture seule', async ({ pageDocument }) => {
    await expect(pageDocument.avisLectureSeule).toBeVisible()
    await expect(pageDocument.auteur).toContainText('par Camille Tremblay (Intervenant·e)')
    await expect(pageDocument.principal).toContainText('113')
    await expect(pageDocument.boutonEnregistrer).toHaveCount(0)
  })

  test('revient aux notes du dossier', async ({ page, pageDocument, pageApplication }) => {
    await pageDocument.retourner()

    await expect(page).toHaveURL(`/clients/${MAURICE}/notes`)
    await expect(pageApplication.titre).toHaveText('Maurice Aubert')
  })
})

test.describe('Document introuvable', () => {
  test('indique que le document n’existe pas', async ({ pageDocument, pageApplication }) => {
    await pageDocument.ouvrir(INCONNU)

    await expect(pageApplication.titre).toHaveText('Page introuvable')
  })
})

test.describe('Document selon le compte', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('refuse un document d’un dossier bloqué pour le compte', async ({
    pageDocument,
    pageConnexion,
    pageApplication,
  }) => {
    await pageDocument.ouvrir(NOTE_DOSSIER_BLOQUE)

    await pageConnexion.seConnecter('intervenant', MOT_DE_PASSE)

    await expect(pageApplication.titre).toHaveText('Accès refusé')
  })

  test('refuse à un compte sans accès aux dossiers le document d’un autre auteur', async ({
    pageDocument,
    pageConnexion,
    pageApplication,
  }) => {
    await pageDocument.ouvrir(NOTE_CAMILLE_MAURICE)

    await pageConnexion.seConnecter('saisie', MOT_DE_PASSE)

    await expect(pageApplication.titre).toHaveText('Accès refusé')
  })

  test('cache le client à un compte sans accès aux dossiers', async ({
    pageConnexion,
    pageTableauDeBord,
    pageDocument,
    pageApplication,
  }) => {
    await pageConnexion.ouvrir()
    await pageConnexion.seConnecter('saisie', MOT_DE_PASSE)

    await pageTableauDeBord.ouvrirBrouillon('Irina Clement')

    await expect(pageApplication.titre).toHaveText('Suivi de rencontre')
    await expect(pageDocument.boutonEnregistrer).toBeVisible()
    await expect(pageDocument.lienClient('Irina Clement')).toHaveCount(0)
  })

  test('ramène au tableau de bord un compte sans accès aux dossiers après l’enregistrement', async ({
    page,
    pageConnexion,
    pageTableauDeBord,
    pageDocument,
    pageApplication,
  }) => {
    await pageConnexion.ouvrir()
    await pageConnexion.seConnecter('saisie', MOT_DE_PASSE)
    await pageTableauDeBord.ouvrirBrouillon('Irina Clement')
    await expect(pageApplication.titre).toHaveText('Suivi de rencontre')
    await pageDocument.remplir('Durée (min)', '45')

    await pageDocument.enregistrer()

    await expect(page).toHaveURL('/')
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })
})

test.describe('Saisie rapide', () => {
  test.beforeEach(async ({ pageApplication }) => {
    await pageApplication.ouvrir()
    await expect(pageApplication.titre).toHaveText('Tableau de bord')
  })

  test('enregistre la saisie et repart d’un formulaire vide', async ({
    pageApplication,
    pageDocument,
    notification,
  }) => {
    await pageApplication.navigation.allerA('Inscription')
    await expect(pageApplication.titre).toHaveText('Inscription à une activité')
    await pageDocument.choisirDansListe('Activité', 'Sortie')
    await pageDocument.remplir('Nombre de personnes', '3')

    await pageDocument.enregistrer()

    await expect(notification.message).toHaveText('Modifications enregistrées')
    await expect(pageDocument.champ('Nombre de personnes')).toHaveValue('')
    await expect(pageDocument.liste('Activité')).not.toContainText('Sortie')
  })

  test('réinitialise une saisie commencée après confirmation', async ({
    pageApplication,
    pageDocument,
    dialogueConfirmation,
  }) => {
    await pageApplication.navigation.allerA('Inscription')
    await expect(pageApplication.titre).toHaveText('Inscription à une activité')
    await pageDocument.remplir('Nombre de personnes', '3')

    await pageDocument.reinitialiser()
    await expect(dialogueConfirmation.dialogue).toContainText('Réinitialiser le formulaire ?')
    await dialogueConfirmation.confirmer('Réinitialiser')

    await expect(pageDocument.champ('Nombre de personnes')).toHaveValue('')
  })

  test('exige le client d’un modèle lié à un dossier', async ({ pageApplication, pageDocument }) => {
    await pageApplication.navigation.allerA('Rencontre')
    await expect(pageApplication.titre).toHaveText('Suivi de rencontre')

    await pageDocument.enregistrer()

    await expect(pageDocument.client).toHaveAccessibleDescription('Ce champ est requis')
  })

  test('affiche l’adresse du client choisi', async ({ pageApplication, pageDocument }) => {
    await pageApplication.navigation.allerA('Rencontre')
    await expect(pageApplication.titre).toHaveText('Suivi de rencontre')

    await pageDocument.choisirClient('Maurice', 'Maurice Aubert')

    await expect(pageDocument.client).toHaveValue('Maurice Aubert')
    await expect(pageDocument.principal).toContainText('5581 Moulin Oberkampf · Québec G4E 7A5')
  })
})
