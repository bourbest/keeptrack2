import type { Page } from '@playwright/test'

/** A client file's notes tab: one article per evolution note, the most recent first. */
export class PageNotesClient {
  readonly notes
  readonly lienNouvelleNote

  constructor(page: Page) {
    const principal = page.getByRole('main')
    this.notes = principal.getByRole('article')
    this.lienNouvelleNote = principal.getByRole('link', { name: 'Nouvelle note' })
  }

  /** A note, by a text it shows (its author, a sentence…). */
  note(texte: string) {
    return this.notes.filter({ hasText: texte })
  }

  boutonModifier(texte: string) {
    return this.note(texte).getByRole('link', { name: /^Modifier la note du / })
  }

  boutonSupprimer(texte: string) {
    return this.note(texte).getByRole('button', { name: /^Supprimer la note du / })
  }

  /** "Nouvelle" / "Modifiée": the note's unread notification; a click marks it as read. */
  badge(texte: string, libelle: string) {
    return this.note(texte).getByRole('button', { name: libelle, exact: true })
  }

  async creerNote() {
    await this.lienNouvelleNote.click()
  }

  async supprimerNote(texte: string) {
    await this.boutonSupprimer(texte).click()
  }

  async marquerCommeLue(texte: string, libelle: string) {
    await this.badge(texte, libelle).click()
  }
}
