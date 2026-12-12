import type { StoredNode } from '@keeptrack/shared/document-validation'
import { ObjectId } from 'mongodb'
import { describe, expect, it } from 'vitest'
import { clientColumns, documentColumns, MAX_CELL_LENGTH, nodesWithArchivedChoices, toCell } from './columns'
import { htmlToText } from './plain-text'
import { sheetName } from './workbook'

const labels = (fr: string, en: string) => ({ fr, en })

const node = (id: string, controlType: string, fields: Partial<StoredNode> = {}): StoredNode => ({
  id,
  controlType,
  parentId: 'c0',
  order: 0,
  labels: labels(`${id} fr`, `${id} en`),
  ...fields,
})

const topics = node('topics', 'checkbox-list', {
  choices: [
    { id: '1', labels: labels('Logement', 'Housing') },
    { id: '2', labels: labels('Emploi', 'Work'), isArchived: true },
    { id: 3, labels: labels('Santé', 'Health'), isArchived: true },
  ],
})

const fields = [
  node('c1', 'grid'),
  node('title', 'title'),
  node('text', 'input'),
  topics,
  node('kind', 'radio-list', { choices: [{ id: 'a', labels: labels('Aîné', 'Senior') }] }),
  node('place', 'address'),
  node('notes', 'rich-text'),
  node('grid', 'table'),
]

interface Row {
  _id: ObjectId
  values?: Record<string, unknown>
}

const columnsOf = (lang: 'fr' | 'en', present = new Map<string, Set<string>>()) =>
  documentColumns(fields, (row: Row) => row, { lang, present })

describe('report columns', () => {
  it('reports the old controls, in the order of the fields, with the document id first', () => {
    expect(columnsOf('fr').map((column) => column.header)).toEqual([
      'Id document',
      'text fr',
      'topics fr - Logement',
      'kind fr',
      'place fr - #',
      'place fr - rue',
      'place fr - app',
      'place fr - ville',
      'place fr - code postal',
      'notes fr',
    ])
    expect(columnsOf('en').map((column) => column.header)).toEqual([
      'Document id',
      'text en',
      'topics en - Housing',
      'kind en',
      'place en - #',
      'place en - street',
      'place en - apt',
      'place en - city',
      'place en - postal code',
      'notes en',
    ])
  })

  it('keeps an archived choice present in the reported values', () => {
    expect(nodesWithArchivedChoices(fields)).toEqual([topics])
    const headers = columnsOf('fr', new Map([['topics', new Set(['3'])]])).map((column) => column.header)
    expect(headers.filter((header) => header.startsWith('topics'))).toEqual([
      'topics fr - Logement',
      'topics fr - Santé',
    ])
  })

  it('writes the cells of each control', () => {
    const id = new ObjectId()
    const row: Row = {
      _id: id,
      values: {
        text: 'Bonjour',
        topics: ['1', 3],
        kind: 'a',
        place: { civicNumber: 12, streetName: 'rue des Érables', city: 'Québec', postalCode: 'G1A 1A1' },
        notes: '<p>Première &amp; <strong>seconde</strong></p><ul><li>un</li></ul>',
      },
    }
    const cells = columnsOf('fr', new Map([['topics', new Set(['3'])]])).map((column) => column.value(row))
    expect(cells).toEqual([
      id.toHexString(),
      'Bonjour',
      1,
      1,
      'Aîné',
      12,
      'rue des Érables',
      null,
      'Québec',
      'G1A 1A1',
      'Première & seconde\n * un',
    ])
  })

  it('leaves the cells of missing or malformed values empty', () => {
    const cells = columnsOf('fr').map((column) =>
      column.value({ _id: new ObjectId(), values: { topics: 'x', kind: 'zz', place: 'x', notes: 3 } }),
    )
    expect(cells.slice(1)).toEqual(Array.from({ length: 9 }, () => null))
  })

  it('reads the legacy values: a choice as a one-element array, false, titles and unknown keys', () => {
    const cells = columnsOf('fr').map((column) =>
      column.value({
        _id: new ObjectId(),
        values: { title: '', text: '', kind: ['a'], notes: '<p><br></p><p></p>', removed: new Date(), other: true },
      }),
    )
    expect(cells.slice(1)).toEqual(['', null, 'Aîné', null, null, null, null, null, null])
    const kindOf = (kind: unknown) => columnsOf('fr')[3].value({ _id: new ObjectId(), values: { kind } })
    expect(kindOf(false)).toBeNull()
    expect(kindOf(null)).toBeNull()
    expect(kindOf(['a', 'a'])).toBeNull()
  })

  it('reports a repeated id once, by its last node (step 15.4), the archived choices of that node only', () => {
    const archived = [
      { id: '1', labels: labels('Un', 'One') },
      { id: '2', labels: labels('Deux', 'Two'), isArchived: true },
    ]
    const repeated = [
      node('dup', 'checkbox', { labels: labels('Case', 'Box') }),
      node('dup', 'radio-list', { labels: labels('Choix', 'Choice'), choices: archived }),
      node('list', 'checkbox-list', { labels: labels('Liste', 'List'), choices: archived }),
      node('list', 'input', { labels: labels('Texte', 'Text') }),
    ]
    const columns = documentColumns(repeated, (row: Row) => row, { lang: 'fr' })
    expect(columns.map((column) => column.header)).toEqual(['Id document', 'Choix', 'Texte'])
    expect(columns[1].value({ _id: new ObjectId(), values: { dup: '2' } })).toBe('Deux')
    expect(nodesWithArchivedChoices(repeated)).toEqual([])
    const client = clientColumns(repeated, (row: { _id: ObjectId; [field: string]: unknown }) => row, { lang: 'fr' })
    expect(client.map((column) => column.header)).toEqual(['Id participant', 'Choix', 'Texte'])
  })

  describe('odd production data', () => {
    const oddFields = [
      node('onlyEn', 'input', { labels: { en: 'Only en' } }),
      node('onlyFr', 'input', { labels: { fr: 'Seulement fr' } }),
      node('blankFr', 'input', { labels: { fr: '', en: 'Blank fr' } }),
      node('badFr', 'input', { labels: { fr: 5, en: 'Bad fr' } }),
      node('noLabels', 'input', { labels: undefined }),
      node('odd', 'checkbox-list', {
        labels: { fr: 'Odd', en: 'Odd' },
        choices: [
          { id: 'x' },
          { id: 'y', labels: { en: 'Why' } },
          { id: 'z', labels: { fr: 'Zed' } },
          { labels: labels('Sans id', 'No id') },
          { id: {}, labels: labels('Objet', 'Object') },
        ],
      }),
      node('kind', 'radio-list', {
        labels: { fr: 'Genre', en: 'Kind' },
        choices: [{ labels: labels('Sans id', 'No id') }, { id: 'n', labels: {} }],
      }),
      node('place', 'address'),
    ]
    const oddColumns = (lang: 'fr' | 'en') => documentColumns(oddFields, (row: Row) => row, { lang })

    it('falls back on the other language, then on the id, then on nothing', () => {
      expect(oddColumns('fr').map((column) => column.header)).toEqual([
        'Id document',
        'Only en',
        'Seulement fr',
        'Blank fr',
        'Bad fr',
        'noLabels',
        'Odd - ',
        'Odd - Why',
        'Odd - Zed',
        'Odd - Sans id',
        'Odd - Objet',
        'Genre',
        'place fr - #',
        'place fr - rue',
        'place fr - app',
        'place fr - ville',
        'place fr - code postal',
      ])
      expect(oddColumns('en').map((column) => column.header)).toEqual([
        'Document id',
        'Only en',
        'Seulement fr',
        'Blank fr',
        'Bad fr',
        'noLabels',
        'Odd - ',
        'Odd - Why',
        'Odd - Zed',
        'Odd - No id',
        'Odd - Object',
        'Kind',
        'place en - #',
        'place en - street',
        'place en - apt',
        'place en - city',
        'place en - postal code',
      ])
    })

    it('matches a choice only on an id stored as a string or a number', () => {
      const values = { odd: [true, {}, null], kind: undefined, place: null }
      const cells = oddColumns('fr').map((column) => column.value({ _id: new ObjectId(), values }))
      expect(cells.slice(1)).toEqual(Array.from({ length: 16 }, () => null))
      const kindOf = (kind: unknown) => oddColumns('fr')[11].value({ _id: new ObjectId(), values: { kind } })
      expect(kindOf('n')).toBeNull()
      expect(kindOf({})).toBeNull()
    })

    it('reports no column for a checkbox-list without choices, and an empty cell for a radio-list', () => {
      const columns = documentColumns(
        [node('a', 'checkbox-list', { choices: undefined }), node('b', 'radio-list', { choices: undefined })],
        (row: Row) => row,
        { lang: 'fr' },
      )
      expect(columns.map((column) => column.header)).toEqual(['Id document', 'b fr'])
      expect(columns[1].value({ _id: new ObjectId(), values: { b: 'x' } })).toBeNull()
    })

    it('never counts an archived choice without a usable id as present', () => {
      const archived = node('a', 'checkbox-list', {
        choices: [
          { labels: labels('Sans id', 'No id'), isArchived: true },
          { id: 'k', labels: labels('K', 'K'), isArchived: true },
        ],
      })
      const columns = documentColumns([archived], (row: Row) => row, {
        lang: 'fr',
        present: new Map([['a', new Set(['', 'k'])]]),
      })
      expect(columns.map((column) => column.header)).toEqual(['Id document', 'a fr - K'])
    })

    it('leaves a rich text stored as an array empty', () => {
      const [, notes] = documentColumns([node('notes', 'rich-text')], (row: Row) => row, { lang: 'fr' })
      expect(notes.value({ _id: new ObjectId(), values: { notes: ['<p>Un</p>'] } })).toBeNull()
    })

    it('lists archived choices only for a checkbox-list', () => {
      const archived = node('a', 'checkbox-list', { choices: [{ id: '1', isArchived: true }] })
      const plain = node('b', 'checkbox-list', { choices: [{ id: '1' }, { id: '2' }] })
      const noChoices = node('c', 'checkbox-list', { choices: undefined })
      const radio = node('d', 'radio-list', { choices: [{ id: '1', isArchived: true }] })
      expect(nodesWithArchivedChoices([plain, radio, noChoices, archived])).toEqual([archived])
    })
  })

  it('adds the client id and the date the consent last changed', () => {
    const changedOn = new Date('2024-03-01T10:00:00.000Z')
    const client = {
      _id: new ObjectId(),
      firstName: 'Camille',
      acceptPublipostage: true,
      acceptPublipostageModifiedOn: changedOn,
    }
    const columns = clientColumns(
      [node('firstName', 'input'), node('acceptPublipostage', 'checkbox')],
      (row: typeof client | null) => row,
      { lang: 'fr' },
    )
    expect(columns.map((column) => column.header)).toEqual([
      'Id participant',
      'firstName fr',
      'acceptPublipostage fr',
      'Accepte publi. modifié le',
    ])
    expect(columns.map((column) => column.value(client))).toEqual([
      client._id.toHexString(),
      'Camille',
      true,
      changedOn,
    ])
    expect(columns.map((column) => column.value(null))).toEqual([null, null, null, null])
  })

  it('converts any stored value to a cell', () => {
    expect(toCell('x'.repeat(MAX_CELL_LENGTH + 5))).toHaveLength(MAX_CELL_LENGTH)
    expect(toCell(Number.NaN)).toBeNull()
    expect(toCell(new Date('invalid'))).toBeNull()
    expect(toCell({ a: 1 })).toBe('{"a":1}')
    expect(toCell(false)).toBe(false)
  })
})

describe('htmlToText', () => {
  it('keeps the text of rich text, a line per block', () => {
    expect(htmlToText('<p>Un</p><p class="ql-indent-1">Deux<br>trois</p>')).toBe('Un\nDeux\ntrois')
    expect(htmlToText('<h2>Titre</h2><p><a href="https://example.com">lien</a> <img src="x.png"></p>')).toBe(
      'Titre\n\nlien',
    )
    expect(htmlToText('<ol><li><p>a</p><ol><li>b</li></ol></li></ol>')).toBe('1. a\n    1. b')
    expect(htmlToText('<p><br></p>')).toBe('')
  })

  it('does not wrap long lines', () => {
    const line = Array.from({ length: 40 }, (_, index) => `mot${index}`).join(' ')
    expect(htmlToText(`<p>${line}</p>`)).toBe(line)
  })
})

describe('sheetName', () => {
  it('gives a name Excel opens', () => {
    expect(sheetName('Suivi / rencontre: [2024]?', 'rapport')).toBe('Suivi   rencontre   2024')
    expect(sheetName("'Un modèle au nom beaucoup trop long pour Excel'", 'rapport')).toBe(
      'Un modèle au nom beaucoup trop',
    )
    expect(sheetName('*?', 'rapport')).toBe('rapport')
    expect(sheetName("  ''x''  ", 'rapport')).toBe('x')
    expect(sheetName("x'y", 'rapport')).toBe("x'y")
    expect(sheetName("' x '", 'rapport')).toBe('x')
    expect(sheetName(" 'x' ", 'rapport')).toBe('x')
  })
})
