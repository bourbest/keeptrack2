import { EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import { toFormTemplate } from '@src/api/form-template-transform'
import { seedFormTemplates } from '@src/api/fixtures/form-templates'
import { parseDateOnly } from '@src/types/date-only'
import type { FormTemplate } from '@src/types/form-template'
import { describe, expect, it } from 'vitest'
import {
  byDocumentDateDesc,
  getCreatableTemplates,
  getPreviewType,
  getUploadDefaults,
  isLinkable,
} from './client-content'

describe('byDocumentDateDesc', () => {
  const item = (documentDate: string, createdOn: string) => ({
    documentDate: parseDateOnly(documentDate),
    createdOn: new Date(createdOn),
  })

  it('puts the most recent day first, then the most recently created', () => {
    const items = [
      item('2026-01-10', '2026-01-10T10:00:00Z'),
      item('2026-03-01', '2026-03-01T08:00:00Z'),
      item('2026-01-10', '2026-01-12T09:00:00Z'),
    ]
    expect(items.toSorted(byDocumentDateDesc)).toEqual([items[1], items[2], items[0]])
  })
})

describe('getCreatableTemplates', () => {
  const templates = seedFormTemplates.map(toFormTemplate)
  const named = (name: string, id: string): FormTemplate => ({ ...templates[2], id, name })

  it('keeps the client-linked templates that are not archived, without the evolution note', () => {
    const ids = getCreatableTemplates(templates, 'fr').map((template) => template.id)
    expect(ids).not.toContain(EVOLUTIVE_NOTE_FORM_ID)
    expect(ids.length).toBeGreaterThan(0)
    for (const id of ids) {
      const template = templates.find((candidate) => candidate.id === id)!
      expect(template.clientLink).toBe('mandatory')
      expect(template.isArchived).toBe(false)
    }
  })

  it('sorts by name in the given language', () => {
    const sorted = getCreatableTemplates(
      [named('Évaluation', 'b'), named('Zoothérapie', 'c'), named('Accueil', 'a')],
      'fr',
    )
    expect(sorted.map((template) => template.id)).toEqual(['a', 'b', 'c'])
  })
})

describe('getPreviewType', () => {
  it('opens PDFs, images and text in a tab, whatever the case of the extension', () => {
    expect(getPreviewType('rapport.PDF')).toBe('application/pdf')
    expect(getPreviewType('photo.jpeg')).toBe('image/jpeg')
    expect(getPreviewType('notes.txt')).toBe('text/plain')
    expect(getPreviewType('scan.png')).toBe('image/png')
    expect(getPreviewType('photo.jpg')).toBe('image/jpeg')
    expect(getPreviewType('anim.gif')).toBe('image/gif')
    expect(getPreviewType('image.webp')).toBe('image/webp')
    expect(getPreviewType('image.bmp')).toBe('image/bmp')
    expect(getPreviewType('archive.tar.pdf')).toBe('application/pdf')
    expect(getPreviewType('.pdf')).toBe('application/pdf')
  })

  it('downloads the rest, SVG and HTML included', () => {
    expect(getPreviewType('lettre.docx')).toBeNull()
    expect(getPreviewType('dessin.svg')).toBeNull()
    expect(getPreviewType('page.html')).toBeNull()
    expect(getPreviewType('sans-extension')).toBeNull()
    expect(getPreviewType('pdf')).toBeNull()
  })
})

describe('getUploadDefaults', () => {
  it('keeps the name and takes the local day of the last change', () => {
    const lastModified = new Date(2026, 9, 25, 23, 30).getTime()
    expect(getUploadDefaults({ name: 'scan.pdf', lastModified })).toEqual({
      name: 'scan.pdf',
      documentDate: '2026-10-25',
    })
  })
})

describe('isLinkable', () => {
  it('refuses the file itself and the files already linked', () => {
    const linked = new Set(['b'])
    expect(isLinkable('a', 'a', linked)).toBe(false)
    expect(isLinkable('b', 'a', linked)).toBe(false)
    expect(isLinkable('c', 'a', linked)).toBe(true)
  })
})
