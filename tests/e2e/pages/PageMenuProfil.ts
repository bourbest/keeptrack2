import type { Page } from '@playwright/test'

/** The app bar's profile menu (its mock-only entries are left out: no test uses them, see `expirerLaSession`). */
export class PageMenuProfil {
  readonly bouton
  readonly menu
  readonly changerMotDePasse
  readonly deconnexion

  constructor(page: Page) {
    this.bouton = page.getByRole('button', { name: 'Ouvrir le menu du profil' })
    this.menu = page.getByRole('menu')
    this.changerMotDePasse = this.menu.getByRole('menuitem', { name: 'Changer le mot de passe' })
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
}
