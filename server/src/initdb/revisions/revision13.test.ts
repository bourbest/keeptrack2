import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import { type Document, ObjectId } from 'mongodb'
import { isDeepStrictEqual } from 'node:util'
import { beforeEach, describe, expect, it } from 'vitest'
import { LEGACY_FALSE_RADIO_ID, LEGACY_RESAVABLE_ID } from '../../testing/seed/legacy-documents'
import { LEGACY_TEMPLATE_ID, legacyTemplates } from '../../testing/seed/legacy-templates'
import { createSeed, loadSeed } from '../../testing/seed/seed'
import { setupTestDb } from '../../testing/test-app'
import { REVISIONS, runInitDb } from '../initdb'
import { BATCH_SIZE, revision13 } from './revision13'

const { db, collections } = setupTestDb()

beforeEach(async () => {
  await db.dropDatabase()
})

const COLLECTIONS = ['FormTemplate', 'ClientDocument', 'ClientFile']

const contents = async () =>
  Object.fromEntries(
    await Promise.all(
      COLLECTIONS.map(async (name) => [name, await db.collection(name).find({}).sort({ _id: 1 }).toArray()] as const),
    ),
  )

const isPlain = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype

/** Every leaf that differs, `path: before → after` (JSON). */
const differences = (before: unknown, after: unknown, path = ''): string[] => {
  if ((isPlain(before) && isPlain(after)) || (Array.isArray(before) && Array.isArray(after))) {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)])
    return [...keys].flatMap((key) =>
      differences(
        (before as Record<string, unknown>)[key],
        (after as Record<string, unknown>)[key],
        path ? `${path}.${key}` : key,
      ),
    )
  }
  return isDeepStrictEqual(before, after) ? [] : [`${path}: ${JSON.stringify(before)} → ${JSON.stringify(after)}`]
}

/** The changes between two `contents()`, `Collection id path: before → after`. */
const changes = (before: Record<string, Document[]>, after: Record<string, Document[]>) =>
  COLLECTIONS.flatMap((name) => {
    expect(after[name].map(({ _id }) => String(_id))).toEqual(before[name].map(({ _id }) => String(_id)))
    return before[name].flatMap((document, index) =>
      differences(document, after[name][index]).map((change) => `${name} ${String(document._id)} ${change}`),
    )
  })

const atRevision12 = () =>
  collections.dbRevisions.insertMany(
    REVISIONS.filter(({ number }) => number <= 12).map(({ number, description }) => ({
      _id: number,
      appliedOn: '2021-05-01T12:00:00.000Z',
      description,
    })),
  )

const node = (id: string, controlType: string, extra: Document = {}) => ({
  id,
  controlType,
  labels: { fr: id, en: id },
  parentId: 'c0',
  ...extra,
})

const meetingId = new ObjectId()
const archivedId = new ObjectId()
const modifiedOn = new Date('2019-06-01T14:00:00Z')
const documentOf = (formId: ObjectId, values: Document) => ({ _id: new ObjectId(), formId, values, modifiedOn })

/** A production-like database: active and archived templates, the client form, documents and client files. */
const insertLegacy = async () => {
  await db.collection('FormTemplate').insertMany([
    {
      _id: meetingId,
      name: 'Suivi',
      isArchived: false,
      fields: [
        node('t1', 'title', { headerLevel: '2' }),
        node('t2', 'title', { headerLevel: 1 }),
        node('t3', 'title', { headerLevel: 'h2' }),
        node('r1', 'radio-list'),
        node('k1', 'combobox'),
        node('b1', 'checkbox'),
        node('l1', 'checkbox-list'),
        // A repeated id: the last node decides, a radio list here, a checkbox there.
        node('d1', 'checkbox'),
        node('d1', 'radio-list'),
        node('d2', 'radio-list'),
        node('d2', 'checkbox'),
      ],
      modifiedOn,
    },
    {
      _id: archivedId,
      name: 'Suivi',
      isArchived: true,
      fields: [node('t1', 'title', { headerLevel: '4' }), node('r1', 'radio-list'), node('k1', 'combobox')],
      modifiedOn,
    },
    {
      _id: new ObjectId(CLIENT_FORM_ID),
      name: 'Participant',
      fields: [
        node('c1', 'title', { headerLevel: '3' }),
        node('pronoun', 'radio-list'),
        node('gender', 'combobox'),
        node('acceptPublipostage', 'checkbox'),
      ],
    },
  ])
  const documents = [
    documentOf(meetingId, {
      t1: '',
      r1: false,
      k1: ['2'],
      b1: false,
      l1: ['1'],
      d1: false,
      d2: false,
      orphan: false,
      orphanArray: ['x'],
    }),
    documentOf(meetingId, { r1: null, k1: [] }),
    documentOf(meetingId, { r1: '1', k1: ['1', '2'] }),
    documentOf(meetingId, { r1: [false], k1: [3] }),
    documentOf(meetingId, { r1: '', k1: '2' }),
    documentOf(archivedId, { r1: false, k1: ['1'] }),
    // A template that no longer exists: nothing tells the type of its values.
    documentOf(new ObjectId(), { r1: false, k1: ['1'] }),
  ]
  await db.collection('ClientDocument').insertMany(documents)
  const clientFiles = [
    { _id: new ObjectId(), pronoun: false, gender: ['f'], acceptPublipostage: false, other: ['x'], modifiedOn },
    { _id: new ObjectId(), pronoun: '1', gender: '2', modifiedOn },
    { _id: new ObjectId(), modifiedOn },
  ]
  await db.collection('ClientFile').insertMany(clientFiles)
  return { documents, clientFiles }
}

describe('revision 13', () => {
  it('normalizes the simple legacy forms, nothing else', async () => {
    await atRevision12()
    const { documents, clientFiles } = await insertLegacy()
    const before = await contents()

    expect(await runInitDb(db)).toEqual([13])

    const [first, , , , , archived] = documents.map(({ _id }) => _id.toHexString())
    expect(changes(before, await contents()).sort()).toEqual(
      [
        `FormTemplate ${meetingId.toHexString()} fields.0.headerLevel: "2" → 2`,
        `FormTemplate ${archivedId.toHexString()} fields.0.headerLevel: "4" → 4`,
        `FormTemplate ${CLIENT_FORM_ID} fields.0.headerLevel: "3" → 3`,
        `ClientDocument ${first} values.r1: false → null`,
        `ClientDocument ${first} values.k1: ["2"] → "2"`,
        `ClientDocument ${first} values.d1: false → null`,
        `ClientDocument ${archived} values.r1: false → null`,
        `ClientDocument ${archived} values.k1: ["1"] → "1"`,
        `ClientFile ${clientFiles[0]._id.toHexString()} pronoun: false → null`,
        `ClientFile ${clientFiles[0]._id.toHexString()} gender: ["f"] → "f"`,
      ].sort(),
    )
  })

  it('changes nothing on a second run', async () => {
    await insertLegacy()
    await revision13.apply(db, () => {})
    const before = await contents()
    await revision13.apply(db, () => {})
    expect(changes(before, await contents())).toEqual([])
  })

  it('runs on a database without templates nor client form', async () => {
    await revision13.apply(db, () => {})
    expect(await db.collection('FormTemplate').countDocuments()).toBe(0)
  })

  it('writes in batches: every document normalized', async () => {
    await insertLegacy()
    const count = BATCH_SIZE * 2 + 1
    await db
      .collection('ClientDocument')
      .insertMany(Array.from({ length: count }, (_, index) => documentOf(meetingId, { r1: false, k1: [`${index}`] })))
    const lines: string[] = []
    await revision13.apply(db, (line) => lines.push(line))

    // The batch, the first legacy document and the one already null.
    expect(await db.collection('ClientDocument').countDocuments({ formId: meetingId, 'values.r1': null })).toBe(
      count + 2,
    )
    // Left: `[3]` (not a string) and the document of a missing template.
    expect(await db.collection('ClientDocument').countDocuments({ 'values.k1': { $size: 1 } })).toBe(2)
    // Counts only, never a value.
    expect(lines).toEqual([
      'headerLevel as a number: 3 templates',
      `radio list false / combobox array: ${count + 2} documents`,
      'radio list false / combobox array: 1 client files',
    ])
  })

  it("on the seed: only the legacy documents' choices and the legacy template's levels", async () => {
    await loadSeed(collections, await createSeed())
    const before = await contents()

    await revision13.apply(db, () => {})

    const level = (id: string) => legacyTemplates[0].fields.findIndex((field) => field.id === id)
    expect(changes(before, await contents()).sort()).toEqual(
      [
        `FormTemplate ${LEGACY_TEMPLATE_ID} fields.${level('c2')}.headerLevel: "2" → 2`,
        `FormTemplate ${LEGACY_TEMPLATE_ID} fields.${level('c11')}.headerLevel: "3" → 3`,
        `FormTemplate ${LEGACY_TEMPLATE_ID} fields.${level('c19')}.headerLevel: "4" → 4`,
        `ClientDocument ${LEGACY_FALSE_RADIO_ID} values.c5: ["2"] → "2"`,
        `ClientDocument ${LEGACY_FALSE_RADIO_ID} values.c8: false → null`,
        `ClientDocument ${LEGACY_RESAVABLE_ID} values.c5: ["1"] → "1"`,
      ].sort(),
    )
  })
})
