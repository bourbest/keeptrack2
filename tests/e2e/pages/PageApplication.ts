import type { Page } from '@playwright/test'
import { PageMenuProfil } from './PageMenuProfil'
import { PageNavigation } from './PageNavigation'

/** The authenticated shell: app bar, navigation drawer, profile menu and the page's title. */
export class PageApplication {
  readonly navigation
  readonly menuProfil
  readonly lienAccueil
  /** Switches between French and English; named in the current language. */
  readonly boutonLangue
  /** The page's `h1` (`PageContainer`). */
  readonly titre

  constructor(private readonly page: Page) {
    this.navigation = new PageNavigation(page)
    this.menuProfil = new PageMenuProfil(page)
    this.lienAccueil = page.getByRole('banner').getByRole('link', { name: 'KeepTrack' })
    this.titre = page.getByRole('main').getByRole('heading', { level: 1 })
    this.boutonLangue = page.getByRole('banner').getByRole('button', { name: /^(Langue|Language)$/ })
  }

  async ouvrir() {
    await this.page.goto('/')
  }

  async changerDeLangue() {
    await this.boutonLangue.click()
  }

  /** Through the app bar's logo, without reloading the app. */
  async allerALAccueil() {
    await this.lienAccueil.click()
  }
}
