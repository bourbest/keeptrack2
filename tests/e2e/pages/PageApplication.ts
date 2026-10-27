import type { Page } from '@playwright/test'
import { PageMenuProfil } from './PageMenuProfil'
import { PageNavigation } from './PageNavigation'

/** The authenticated shell: app bar, navigation drawer, profile menu and the page's title. */
export class PageApplication {
  readonly navigation
  readonly menuProfil
  readonly lienAccueil
  /** The page's `h1` (`PageContainer`). */
  readonly titre

  constructor(private readonly page: Page) {
    this.navigation = new PageNavigation(page)
    this.menuProfil = new PageMenuProfil(page)
    this.lienAccueil = page.getByRole('banner').getByRole('link', { name: 'KeepTrack' })
    this.titre = page.getByRole('main').getByRole('heading', { level: 1 })
  }

  async ouvrir() {
    await this.page.goto('/')
  }

  /** Through the app bar's logo, without reloading the app. */
  async allerALAccueil() {
    await this.lienAccueil.click()
  }
}
