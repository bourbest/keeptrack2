import type { Page } from '@playwright/test'

/** The toast of `SnackbarHost`, one at a time. Unlike inline error alerts, it has a close button. */
export class PageNotification {
  readonly boutonFermer
  readonly message

  constructor(page: Page) {
    this.message = page.getByRole('alert').filter({ has: page.getByRole('button', { name: 'Fermer' }) })
    this.boutonFermer = this.message.getByRole('button', { name: 'Fermer' })
  }

  async fermer() {
    await this.boutonFermer.click()
  }
}
