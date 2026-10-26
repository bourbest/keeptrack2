import type { Page } from '@playwright/test'

/** The app bar's profile menu. The mock entries exist only with the MSW mock. */
export class PageMenuProfil {
  readonly bouton
  readonly menu
  readonly changerMotDePasse
  readonly simulerExpirationSession
  readonly reinitialiserDonneesMock
  readonly deconnexion

  constructor(page: Page) {
    this.bouton = page.getByRole('button', { name: 'Ouvrir le menu du profil' })
    this.menu = page.getByRole('menu')
    this.changerMotDePasse = this.menu.getByRole('menuitem', { name: 'Changer le mot de passe' })
    this.simulerExpirationSession = this.menu.getByRole('menuitem', { name: "Simuler l'expiration de la session" })
    this.reinitialiserDonneesMock = this.menu.getByRole('menuitem', { name: 'Réinitialiser les données mock' })
    this.deconnexion = this.menu.getByRole('menuitem', { name: 'Se déconnecter' })
  }

  async ouvrir() {
    await this.bouton.click()
  }

  async seDeconnecter() {
    await this.ouvrir()
    await this.deconnexion.click()
  }

  async allerAuChangementDeMotDePasse() {
    await this.ouvrir()
    await this.changerMotDePasse.click()
  }

  async simulerExpirationDeSession() {
    await this.ouvrir()
    await this.simulerExpirationSession.click()
  }

  async reinitialiserLesDonneesMock() {
    await this.ouvrir()
    await this.reinitialiserDonneesMock.click()
  }
}
