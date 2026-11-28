import { expect, test } from './fixtures'

// Fictitious seed files (server/src/testing/seed/seed.ts).
// Notes by Alex Gagnon (draft), Administrateur admin (draft) and Camille Tremblay (completed); one "Suivi de
// rencontre"; files br_ler.pdf, hi.docx, blablabla_de_par.pdf.
const MAURICE = 'f95d34b8eb792ef6ea6dead8'
const BERTHE = '7f3a4ac6c6aebcddaf8b2ca0' // Its only note has an unread change.
const NOTE_EVOLUTIVE = '5c68cc728942ac414cc80f58'
const SUIVI_DE_RENCONTRE = '6a1f00000000000000000001'

test.describe('Notes d’évolution du dossier', () => {
  test.beforeEach(async ({ pageDossierClient, pageApplication }) => {
    await pageDossierClient.ouvrir(MAURICE)
    await expect(pageApplication.titre).toHaveText('Maurice Aubert')
  })

  test('liste les notes du dossier', async ({ pageDossierClient }) => {
    await expect(pageDossierClient.notes.notes).toHaveCount(3)
  })

  test('ne permet pas de modifier la note complétée d’un autre auteur', async ({ pageDossierClient }) => {
    await expect(pageDossierClient.notes.note('Camille Tremblay')).toBeVisible()

    await expect(pageDossierClient.notes.boutonModifier('Camille Tremblay')).toHaveCount(0)
    await expect(pageDossierClient.notes.boutonSupprimer('Camille Tremblay')).toHaveCount(0)
    await expect(pageDossierClient.notes.boutonModifier('Alex Gagnon')).toBeVisible()
  })

  test('supprime une note après confirmation', async ({ pageDossierClient, dialogueConfirmation, notification }) => {
    await pageDossierClient.notes.supprimerNote('Administrateur admin')
    await dialogueConfirmation.confirmer('Supprimer')

    await expect(notification.message).toHaveText('1 document supprimé')
    await expect(pageDossierClient.notes.notes).toHaveCount(2)
    await expect(pageDossierClient.notes.note('Administrateur admin')).toBeHidden()
  })

  test('ouvre une nouvelle note, puis revient au dossier si on l’annule', async ({
    page,
    pageDossierClient,
    pageDocument,
    pageApplication,
  }) => {
    await pageDossierClient.notes.creerNote()
    await expect(page).toHaveURL(`/clients/${MAURICE}/documents/new/${NOTE_EVOLUTIVE}`)
    await expect(pageApplication.titre).toHaveText('Note évolutive')

    await pageDocument.annuler()

    await expect(page).toHaveURL(`/clients/${MAURICE}/notes`)
    await expect(pageApplication.titre).toHaveText('Maurice Aubert')
  })
})

test.describe('Notifications du dossier', () => {
  test('marque une note comme lue depuis son badge', async ({ pageDossierClient }) => {
    await pageDossierClient.ouvrir(BERTHE)
    await expect(pageDossierClient.onglet("Notes d'évolution")).toHaveAccessibleName(
      "Notes d'évolution 1 notification non lue",
    )

    await pageDossierClient.notes.marquerCommeLue('Camille Tremblay', 'Modifiée')

    await expect(pageDossierClient.notes.badge('Camille Tremblay', 'Modifiée')).toBeHidden()
    await expect(pageDossierClient.onglet("Notes d'évolution")).toHaveAccessibleName("Notes d'évolution")
  })
})

test.describe('Documents du dossier', () => {
  test.beforeEach(async ({ pageDossierClient, pageApplication }) => {
    await pageDossierClient.ouvrir(MAURICE)
    await expect(pageApplication.titre).toHaveText('Maurice Aubert')
    await pageDossierClient.allerAOnglet('Documents')
  })

  test('liste les documents autres que les notes', async ({ pageDossierClient }) => {
    await expect(pageDossierClient.documents.liste.lignes).toHaveCount(1)
    await expect(pageDossierClient.documents.liste.ligne('Suivi de rencontre')).toBeVisible()
  })

  test('crée un document à partir du modèle choisi', async ({ page, pageDossierClient, pageApplication }) => {
    await pageDossierClient.documents.creerDocument('Suivi de rencontre')

    await expect(page).toHaveURL(`/clients/${MAURICE}/documents/new/${SUIVI_DE_RENCONTRE}`)
    await expect(pageApplication.titre).toHaveText('Suivi de rencontre')
  })

  test('supprime les documents cochés après confirmation', async ({
    pageDossierClient,
    dialogueConfirmation,
    notification,
  }) => {
    await pageDossierClient.documents.cocher('Suivi de rencontre')

    await pageDossierClient.documents.supprimer()
    await dialogueConfirmation.confirmer('Supprimer')

    await expect(notification.message).toHaveText('1 document supprimé')
    await expect(pageDossierClient.documents.aucunDocument).toBeVisible()
  })
})

test.describe('Fichiers du dossier', () => {
  test.beforeEach(async ({ pageDossierClient, pageApplication }) => {
    await pageDossierClient.ouvrir(MAURICE)
    await expect(pageApplication.titre).toHaveText('Maurice Aubert')
    await pageDossierClient.allerAOnglet('Fichiers')
  })

  test('ajoute un fichier choisi sur l’ordinateur', async ({ pageDossierClient, dialogueFormulaire, notification }) => {
    await pageDossierClient.fichiers.ajouterFichiers([
      { name: 'compte-rendu-test.txt', mimeType: 'text/plain', buffer: Buffer.from('Contenu fictif') },
    ])
    await expect(dialogueFormulaire.champ('Nom')).toHaveValue('compte-rendu-test.txt')

    await dialogueFormulaire.soumettre('Envoyer')

    await expect(notification.message).toHaveText('1 fichier ajouté')
    await expect(pageDossierClient.fichiers.liste.lignes).toHaveCount(4)
    await expect(pageDossierClient.fichiers.ligne('compte-rendu-test.txt')).toBeVisible()
  })

  test('renomme un fichier', async ({ pageDossierClient, dialogueFormulaire, notification }) => {
    await pageDossierClient.fichiers.modifierFichier('hi.docx')

    await dialogueFormulaire.champ('Nom').fill('bilan.docx')
    await dialogueFormulaire.soumettre()

    await expect(notification.message).toHaveText('Fichiers enregistrés')
    await expect(pageDossierClient.fichiers.ligne('bilan.docx')).toBeVisible()
    await expect(pageDossierClient.fichiers.ligne('hi.docx')).toBeHidden()
  })

  test('exige le nom d’un fichier', async ({ pageDossierClient, dialogueFormulaire }) => {
    await pageDossierClient.fichiers.modifierFichier('hi.docx')

    await dialogueFormulaire.champ('Nom').fill('')
    await dialogueFormulaire.soumettre()

    await expect(dialogueFormulaire.champ('Nom')).toHaveAccessibleDescription('Ce champ est requis')
    await expect(dialogueFormulaire.dialogue).toBeVisible()
  })

  test('supprime les fichiers cochés après confirmation', async ({
    pageDossierClient,
    dialogueConfirmation,
    notification,
  }) => {
    await pageDossierClient.fichiers.cocher('hi.docx')

    await pageDossierClient.fichiers.supprimer()
    await dialogueConfirmation.confirmer('Supprimer')

    await expect(notification.message).toHaveText('1 fichier supprimé')
    await expect(pageDossierClient.fichiers.liste.lignes).toHaveCount(2)
    await expect(pageDossierClient.fichiers.ligne('hi.docx')).toBeHidden()
  })
})
