import type { Page } from '@playwright/test'

/** The navigation drawer, opened from the app bar. Its entries are links named by their label. */
export class PageNavigation {
  readonly boutonMenu
  readonly tiroir
  /** The app bar's links (dashboard, participants, quick entry), from `md`. */
  readonly barre

  constructor(page: Page) {
    this.boutonMenu = page.getByRole('button', { name: 'Ouvrir la navigation' })
    // Unmounted while closed; the dashboard entry is always shown.
    this.tiroir = page.getByRole('presentation').filter({ has: page.getByRole('link', { name: 'Tableau de bord' }) })
    this.barre = page.getByRole('navigation', { name: 'Navigation principale' })
  }

  /** The current page's entry has `aria-current="page"`. */
  lien(libelle: string) {
    return this.tiroir.getByRole('link', { name: libelle, exact: true })
  }

  /** A titled section ("Saisie rapide", "Administration"), a list named by its title; hidden when empty. */
  section(titre: string) {
    return this.tiroir.getByRole('list', { name: titre, exact: true })
  }

  async ouvrir() {
    await this.boutonMenu.click()
  }

  async allerA(libelle: string) {
    await this.ouvrir()
    await this.lien(libelle).click()
  }
}
