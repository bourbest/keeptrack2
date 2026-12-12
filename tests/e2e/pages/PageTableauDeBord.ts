import type { Page } from '@playwright/test'
import { PageListe } from './PageListe'

/** The dashboard (`/`): the followed client files with their unread changes, then the user's drafts. */
export class PageTableauDeBord {
  readonly dossiersSuivis
  readonly listeDossiersSuivis
  readonly documentsACompleter
  readonly listeDocumentsACompleter
  readonly aucunDocumentACompleter

  constructor(private readonly page: Page) {
    this.dossiersSuivis = page.getByRole('region', { name: 'Mes participants suivis' })
    this.listeDossiersSuivis = new PageListe(this.dossiersSuivis)
    this.documentsACompleter = page.getByRole('region', { name: 'Documents à compléter' })
    this.listeDocumentsACompleter = new PageListe(this.documentsACompleter)
    this.aucunDocumentACompleter = this.documentsACompleter.getByText('Aucun document à compléter')
  }

  /** A followed file's unread-change links ("2 nouvelles notes d'évolution"…), the only links starting with a count. */
  notifications(dossier: string) {
    return this.listeDossiersSuivis.ligne(dossier).getByRole('link', { name: /^\d+ / })
  }

  async ouvrir() {
    await this.page.goto('/')
  }

  /** `nom`: the file's last or first name, both link to it. */
  async ouvrirDossier(nom: string) {
    await this.listeDossiersSuivis.lignes.getByRole('link', { name: nom, exact: true }).click()
  }

  async ouvrirNotification(dossier: string, notification: string) {
    await this.notifications(dossier).filter({ hasText: notification }).click()
  }

  /** The draft on `participant`'s file, by the participant's link. */
  async ouvrirBrouillon(participant: string) {
    await this.listeDocumentsACompleter.lignes.getByRole('link', { name: participant, exact: true }).click()
  }
}
