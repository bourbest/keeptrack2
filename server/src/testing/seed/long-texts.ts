import type { ClientDocumentDoc } from '../../db/collections'
import type { Entity } from '../../db/convert'
import { meetingTemplate } from './form-templates'
import { LEGACY_TEMPLATE_ID, legacyValues, REPEATED_NODE_ID } from './legacy-templates'

// Long texts as the old app stored them (doc/plan/step-15.md, 15.5): textareas over several lines (production: up to
// 721 characters, blank lines included), a one-line input of 255 characters (production's longest, on a template
// without `maxLength`), and a rich text of about 4800 characters in Quill 1's HTML: `<p>` only, empty lines as
// `<p><br></p>`, `<strong>`, `<em>`, `<u>` (nested too), tabs at the start of a paragraph and inside it, two spaces in a
// row. Fixed values, no draw: every text fictitious, written for the seed.

/** "Suivi de rencontre": "Objectifs" and "Suites" over several lines, "Compte rendu" of about 4800 characters. */
export const LONG_TEXT_MEETING_ID = '6a1f0000000000000000d001'
/** "Bilan de participation": its first question (an input without `maxLength`) of 255 characters. */
export const LONG_TEXT_INPUT_ID = '6a1f0000000000000000d002'

export const LONG_TEXT_DOCUMENT_IDS = [LONG_TEXT_MEETING_ID, LONG_TEXT_INPUT_ID]

/** "Objectifs" (`maxLength` 500): lines, a blank one among them. */
export const LONG_GOALS = [
  'Stabiliser le logement d’ici l’automne.',
  'Reprendre contact avec la famille, à son rythme.',
  '',
  'Moyen terme :',
  '- terminer l’atelier de cuisine collective ;',
  '- préparer un curriculum vitæ avec le service d’emploi ;',
  '- ouvrir un compte d’épargne, même modeste.',
  '',
  'Le participant fixe lui-même l’ordre des priorités et souhaite revoir la liste à chaque rencontre du mois.',
].join('\n')

/** "Suites" (no `maxLength`): about 720 characters over fourteen lines, two of them blank. */
export const LONG_NEXT_STEPS = [
  'Appeler le propriétaire au sujet du renouvellement du bail avant la fin du mois.',
  'Rassembler les pièces de la demande d’aide au logement : preuve de revenu, bail, relevés.',
  'Prendre rendez-vous à la clinique pour le suivi prévu.',
  '',
  'Accompagner le participant à la banque alimentaire jeudi matin, départ du bureau à 9 h.',
  'Lui remettre l’horaire des ateliers de l’automne.',
  'Vérifier que le formulaire de transport adapté a bien été reçu.',
  '',
  'À la prochaine rencontre :',
  '1. faire le point sur le budget du mois ;',
  '2. relire ensemble la lettre du service d’emploi ;',
  '3. choisir une activité du mardi.',
  'Noter toute absence dans le dossier et rappeler le lendemain.',
  'Transmettre au besoin les coordonnées du comité logement du quartier.',
].join('\n')

/** The rich text's paragraph `n` (1-based): a tab before it, a bold lead, italic, underline, two spaces in a row. */
const reportParagraph = (n: number) =>
  `<p>\t<strong>Point ${n}.</strong> Le participant décrit sa semaine  et les démarches faites depuis la ` +
  `dernière rencontre ; <em>il souhaite poursuivre</em> l’atelier du mardi et <u>revoir son budget</u> avec ` +
  `l’intervenante.\tÀ suivre.</p>`

/** The rich text's last paragraph: plain, so that a test can type at its end. */
export const LONG_REPORT_LAST_PARAGRAPH = '<p>Prochaine rencontre à planifier.</p>'

/** "Compte rendu": about 4800 characters of Quill 1 HTML. */
export const LONG_REPORT = [
  '<p><strong>Résumé de la rencontre</strong></p>',
  '<p><br></p>',
  ...Array.from({ length: 10 }, (_, index) => reportParagraph(index + 1)),
  '<p><br></p>',
  '<p><strong><u>Points à surveiller</u></strong></p>',
  '<p>Rendez-vous médical confirmé pour le 12 ; <u>transport à organiser</u> avec le service bénévole.</p>',
  '<p>\t\tSommeil difficile depuis deux semaines ; <em>en parler au prochain rendez-vous</em>.</p>',
  '<p><br></p>',
  ...Array.from({ length: 9 }, (_, index) => reportParagraph(index + 11)),
  '<p><br></p>',
  LONG_REPORT_LAST_PARAGRAPH,
].join('')

/** The first question of "Bilan de participation": one line of 255 characters. */
export const LONG_INPUT =
  'Il participe aux ateliers du mardi et du jeudi depuis le printemps, aide à la préparation du repas collectif, ' +
  'souhaite s’inscrire au groupe de marche du samedi et demande un accompagnement pour les démarches au centre ' +
  'local d’emploi en septembre prochain.'

type Author = Pick<Entity<ClientDocumentDoc>, 'ownerId' | 'authorName' | 'authorRole'>

const DAY_MS = 86_400_000

/** UTC midnight, as the old server stores days. */
const isoDay = (date: Date) => `${date.toISOString().slice(0, 10)}T00:00:00.000Z`

/** The long text documents of `clientId`, by `author`. After every draw of the seed. Valid by today's rules. */
export const longTextDocuments = (clientId: string, author: Author, now: Date): Entity<ClientDocumentDoc>[] => {
  const document = (id: string, formId: string, daysAgo: number, values: Record<string, unknown>) => {
    const createdOn = new Date(now.getTime() - daysAgo * DAY_MS)
    return {
      id,
      formId,
      clientId,
      status: 'COMPLETE' as const,
      documentDate: isoDay(createdOn),
      values,
      ...author,
      isArchived: false,
      createdOn: createdOn.toISOString(),
      modifiedOn: createdOn.toISOString(),
    }
  }
  return [
    document(LONG_TEXT_MEETING_ID, meetingTemplate.id, 120, {
      c5: '1',
      c6: '2025-02-03T00:00:00.000Z',
      c8: '2',
      c9: ['1', '2'],
      c10: false,
      c12: '90',
      c13: '',
      c14: LONG_GOALS,
      c15: LONG_NEXT_STEPS,
      c17: LONG_REPORT,
    }),
    document(LONG_TEXT_INPUT_ID, LEGACY_TEMPLATE_ID, 115, {
      ...legacyValues({ [REPEATED_NODE_ID]: '1' }),
      c101: LONG_INPUT,
    }),
  ]
}
