import type { Page } from '@playwright/test'

/** The reconnection dialog opened by a 401 (`ReauthenticationDialog`), locked on the signed-in user. */
export class PageReconnexion {
  readonly dialogue
  /** The explanation naming the signed-in user. */
  readonly message
  readonly motDePasse
  readonly boutonReconnexion
  readonly boutonAnnuler
  /** "Ce n'est pas vous ? Se déconnecter". */
  readonly lienDeconnexion
  /** The refused sign-in, above the actions. */
  readonly erreur

  constructor(page: Page) {
    this.dialogue = page.getByRole('dialog', { name: 'Session expirée' })
    this.message = this.dialogue.getByText('Votre session a expiré.')
    this.motDePasse = this.dialogue.getByLabel('Mot de passe')
    this.boutonReconnexion = this.dialogue.getByRole('button', { name: 'Se reconnecter' })
    this.boutonAnnuler = this.dialogue.getByRole('button', { name: 'Annuler' })
    this.lienDeconnexion = this.dialogue.getByRole('button', { name: 'Se déconnecter' })
    this.erreur = this.dialogue.getByRole('alert')
  }

  async seReconnecter(motDePasse: string) {
    await this.motDePasse.fill(motDePasse)
    await this.boutonReconnexion.click()
  }

  async annuler() {
    await this.boutonAnnuler.click()
  }

  async seDeconnecter() {
    await this.lienDeconnexion.click()
  }
}
