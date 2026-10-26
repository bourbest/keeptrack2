import type { Page } from '@playwright/test'

/** `useConfirmDialog`: the title names the dialog; optional message, Cancel and a confirm button. */
export class PageDialogueConfirmation {
  readonly dialogue
  readonly boutonAnnuler

  constructor(page: Page) {
    this.dialogue = page.getByRole('dialog')
    this.boutonAnnuler = this.dialogue.getByRole('button', { name: 'Annuler' })
  }

  /** "Confirmer" unless the caller gave its own label. */
  boutonConfirmer(libelle = 'Confirmer') {
    return this.dialogue.getByRole('button', { name: libelle, exact: true })
  }

  async confirmer(libelle?: string) {
    await this.boutonConfirmer(libelle).click()
  }

  async annuler() {
    await this.boutonAnnuler.click()
  }
}
