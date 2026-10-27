import type { Page } from '@playwright/test'

/** The signed-in account's change-password page (`/profile/password`), opened from the profile menu. */
export class PageMotDePasse {
  readonly motDePasseActuel
  readonly nouveauMotDePasse
  readonly confirmation
  readonly boutonEnregistrer
  readonly boutonAnnuler

  constructor(private readonly page: Page) {
    const principal = page.getByRole('main')
    this.motDePasseActuel = principal.getByRole('textbox', { name: 'Mot de passe actuel', exact: true })
    this.nouveauMotDePasse = principal.getByRole('textbox', { name: 'Nouveau mot de passe', exact: true })
    this.confirmation = principal.getByRole('textbox', { name: 'Confirmer le nouveau mot de passe', exact: true })
    this.boutonEnregistrer = principal.getByRole('button', { name: 'Enregistrer' })
    this.boutonAnnuler = principal.getByRole('button', { name: 'Annuler' })
  }

  /** By direct link: no calling page to go back to. */
  async ouvrir() {
    await this.page.goto('/profile/password')
  }

  async changerMotDePasse(actuel: string, nouveau: string, confirmation = nouveau) {
    await this.motDePasseActuel.fill(actuel)
    await this.nouveauMotDePasse.fill(nouveau)
    await this.confirmation.fill(confirmation)
    await this.boutonEnregistrer.click()
  }

  async annuler() {
    await this.boutonAnnuler.click()
  }
}
