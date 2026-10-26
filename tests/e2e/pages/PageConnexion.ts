import type { Page } from '@playwright/test'

export class PageConnexion {
  readonly titre
  readonly nomUtilisateur
  readonly motDePasse
  readonly boutonConnexion

  constructor(private readonly page: Page) {
    this.titre = page.getByRole('heading', { level: 1, name: 'Connexion' })
    this.nomUtilisateur = page.getByLabel("Nom d'utilisateur")
    this.motDePasse = page.getByLabel('Mot de passe')
    this.boutonConnexion = page.getByRole('button', { name: 'Se connecter' })
  }

  async ouvrir() {
    await this.page.goto('/login')
  }

  async seConnecter(nomUtilisateur: string, motDePasse: string) {
    await this.nomUtilisateur.fill(nomUtilisateur)
    await this.motDePasse.fill(motDePasse)
    await this.boutonConnexion.click()
  }
}
