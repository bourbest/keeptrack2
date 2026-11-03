import { describe, expect, it } from 'vitest'
import { toFormTemplate, toFormTemplateDto } from './form-template-api'
import { evolutiveNoteTemplate, meetingTemplate, seedFormTemplates } from './mock/seed/form-templates'

const fieldsById = (template: ReturnType<typeof toFormTemplate>) =>
  new Map(template.grids.flatMap((grid) => grid.fields).map((field) => [field.id, field]))

describe('form template conversion', () => {
  it.each(seedFormTemplates.map((dto) => [dto.name, dto] as const))('round-trips %s without loss', (_name, dto) => {
    const template = toFormTemplate(dto)
    const back = toFormTemplateDto(template)

    expect(toFormTemplate(back)).toEqual(template)
    // Every stored attribute of the template and of each node is sent back (values may be normalized).
    for (const key of Object.keys(dto)) expect(back).toHaveProperty(key)
    const backNodes = new Map(back.fields.map((node) => [node.id, node]))
    for (const node of dto.fields) {
      expect(backNodes.has(node.id), node.id).toBe(true)
      for (const key of Object.keys(node)) expect(backNodes.get(node.id), `${node.id}.${key}`).toHaveProperty(key)
    }
  })

  it('builds two levels ordered by `order`, ties in list order', () => {
    const template = toFormTemplate(seedFormTemplates[0])
    expect(template.grids.map((grid) => grid.id)).toEqual(['c7', 'c1', 'c11', 'c9', 'c14', 'c17', 'c18'])
    expect(template.grids[1].fields.map((field) => field.id)).toEqual([
      'firstName',
      'lastName',
      'gender',
      'clientTypeId',
      'pronoun',
      'birthDate',
      'originId',
    ])
  })

  it('normalizes the values stored as strings or upper case', () => {
    const note = toFormTemplate(evolutiveNoteTemplate)
    expect(note.clientLink).toBe('mandatory')
    expect(note.usesDraft).toBe(true)
    expect(note.documentDate).toBe('entered')
    expect(fieldsById(note).get('note')).toMatchObject({ controlType: 'rich-text', minHeight: 600, lockRequired: true })

    const meeting = toFormTemplate(meetingTemplate)
    expect(meeting.grids.map((grid) => grid.columnCount)).toEqual([1, 2, 3, 4, 1])
    expect(fieldsById(meeting).get('c12')).toMatchObject({ maxLength: 5 })
    expect(fieldsById(meeting).get('c6')).toMatchObject({ minValue: '2020-01-01', maxValue: '2030-12-31' })
    const table = fieldsById(meeting).get('c19')
    expect(table?.controlType === 'table' && table.columns.map((c) => [c.width, c.isArchived])).toEqual([
      [100, false],
      [100, false],
      [100, true],
    ])
  })

  it('keeps unmodeled nodes and regenerates parentId / order', () => {
    const meeting = toFormTemplate(meetingTemplate)
    expect(fieldsById(meeting).has('c20')).toBe(false)

    const back = toFormTemplateDto(meeting)
    expect(back.fields.find((node) => node.id === 'c20')).toEqual(meetingTemplate.fields.find((n) => n.id === 'c20'))
    expect(back.fields.filter((node) => node.parentId === 'c11').map((node) => node.order)).toEqual([0, 1, 2, 3])
  })

  it('creates a template without id nor timestamps', () => {
    const { id: _id, createdOn: _c, modifiedOn: _m, ...unsaved } = toFormTemplate(meetingTemplate)
    const dto = toFormTemplateDto(unsaved)
    expect(dto).not.toHaveProperty('id')
    expect(dto).not.toHaveProperty('createdOn')
  })

  // The client form created by initdb (and production's) has neither date.
  it('keeps a stored template without timestamps without them', () => {
    const { createdOn: _c, modifiedOn: _m, ...stored } = seedFormTemplates[0]
    const template = toFormTemplate(stored)
    expect(template.createdOn).toBeNull()
    expect(template.modifiedOn).toBeNull()
    const dto = toFormTemplateDto(template)
    expect(dto.id).toBe(stored.id)
    expect(dto).not.toHaveProperty('createdOn')
    expect(dto).not.toHaveProperty('modifiedOn')
  })

  it('sends back the stored timestamps', () => {
    const dto = toFormTemplateDto(toFormTemplate(evolutiveNoteTemplate))
    expect(dto.createdOn).toBe(new Date(evolutiveNoteTemplate.createdOn).toISOString())
    expect(dto.modifiedOn).toBe(new Date(evolutiveNoteTemplate.modifiedOn).toISOString())
  })
})
