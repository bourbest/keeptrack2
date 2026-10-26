import type { Page } from '@playwright/test'

/** `useFormDialog`: a `FormContainer` in a dialog named by its title, with Cancel and a submit button. */
export class PageDialogueFormulaire {
  readonly dialogue
  readonly boutonAnnuler

  constructor(page: Page) {
    this.dialogue = page.getByRole('dialog')
    this.boutonAnnuler = this.dialogue.getByRole('button', { name: 'Annuler' })
  }

  champ(libelle: string) {
    return this.dialogue.getByLabel(libelle)
  }

  /** "Enregistrer" unless the caller gave its own label. */
  boutonSoumettre(libelle = 'Enregistrer') {
    return this.dialogue.getByRole('button', { name: libelle, exact: true })
  }

  async soumettre(libelle?: string) {
    await this.boutonSoumettre(libelle).click()
  }

  async annuler() {
    await this.boutonAnnuler.click()
  }
}
