import { describe, expect, it } from 'vitest'
import { toFormTemplate, toFormTemplateDto } from './form-template-transform'
import { effectiveNodes } from '@keeptrack/shared/document-validation'
import { evolutiveNoteTemplate, legacyTemplate, meetingTemplate, seedFormTemplates } from './fixtures/form-templates'

const fieldsById = (template: ReturnType<typeof toFormTemplate>) =>
  new Map(template.grids.flatMap((grid) => grid.fields).map((field) => [field.id, field]))

describe('form template conversion', () => {
  it.each([...seedFormTemplates, legacyTemplate].map((dto) => [dto.name, dto] as const))(
    'round-trips %s without loss',
    (_name, dto) => {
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
    },
  )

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

  it('treats only a section under the root as a grid, and only a known control in a grid as a field', () => {
    const strayNodes = [
      { id: 'stray-input', controlType: 'input', order: 9, parentId: 'c0' },
      { id: 'stray-grid', controlType: 'grid', order: 9, parentId: 'c1' },
      { id: 'stray-unknown', controlType: 'unknown-control', order: 9, parentId: 'c1' },
    ]
    const dto = { ...meetingTemplate, fields: [...meetingTemplate.fields, ...strayNodes] }
    const template = toFormTemplate(dto)

    expect(template.grids.map((grid) => grid.id)).toEqual(toFormTemplate(meetingTemplate).grids.map((grid) => grid.id))
    for (const { id } of strayNodes) expect(fieldsById(template).has(id), id).toBe(false)
    const back = toFormTemplateDto(template)
    for (const node of strayNodes) expect(back.fields.find((n) => n.id === node.id)).toEqual(node)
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

  it('orders grids and fields by `order` whatever the list order', () => {
    const node = (id: string, controlType: string, parentId: string, order: number) => ({
      id,
      controlType,
      parentId,
      order,
      isSystem: false,
    })
    const template = toFormTemplate({
      ...seedFormTemplates[0],
      fields: [
        node('f2', 'checkbox', 'g1', 2),
        node('g2', 'grid', 'c0', 2),
        node('f0', 'checkbox', 'g1', 0),
        node('g0', 'grid', 'c0', 0),
        node('f1', 'checkbox', 'g1', 1),
        node('g1', 'grid', 'c0', 1),
        node('f3', 'checkbox', 'g1', 3),
      ],
    })
    expect(template.grids.map((grid) => grid.id)).toEqual(['g0', 'g1', 'g2'])
    expect(template.grids[1].fields.map((field) => field.id)).toEqual(['f0', 'f1', 'f2', 'f3'])
  })

  it('sends back exactly the stored attributes, nothing else', () => {
    const labels = { fr: 'F', en: 'E' }
    const locks = {
      lockLabels: false,
      lockRequired: false,
      lockChoiceValues: false,
      lockMaxLength: false,
      lockMinValue: false,
      lockMaxValue: false,
    }
    const dto = {
      id: 't1',
      name: 'T',
      isArchived: false,
      isSystem: true,
      clientLink: 'NO_LINK' as const,
      documentDate: 'USE_CREATION_DATE' as const,
      documentStatus: 'NO_DRAFT' as const,
      documentDateLabels: labels,
      preventShortcut: false,
      createdOn: '2024-03-01T20:00:00.000Z',
      modifiedOn: '2024-03-02T20:00:00.000Z',
      fields: [
        { id: 'g1', controlType: 'grid', columnCount: 2, order: 0, parentId: 'c0', isSystem: true },
        {
          id: 'list',
          controlType: 'radio-list',
          parentId: 'g1',
          order: 0,
          isSystem: false,
          labels,
          ...locks,
          required: false,
          choices: [
            { id: 'a', labels, isArchived: false, isSystem: true },
            { id: 'b', labels, isArchived: true, isSystem: false },
          ],
        },
        {
          id: 'date',
          controlType: 'date',
          parentId: 'g1',
          order: 1,
          isSystem: false,
          labels,
          ...locks,
          required: false,
          minValue: '2020-01-01T00:00:00.000Z',
          maxValue: '2030-12-31T00:00:00.000Z',
          useCurrentDateAsDefaultValue: false,
        },
        {
          id: 'table',
          controlType: 'table',
          parentId: 'g1',
          order: 2,
          isSystem: false,
          labels,
          ...locks,
          columns: [
            { id: 'k1', label: 'K1', width: 100, isArchived: false },
            { id: 'k2', label: 'K2', width: null, isArchived: true },
          ],
          lines: [
            { id: 'l1', label: 'L1', isArchived: true },
            { id: 'l2', label: 'L2', isArchived: false },
          ],
        },
        { id: 'x', controlType: 'legacy-control', parentId: 'g1', order: 3, isSystem: false },
      ],
    }
    const back = toFormTemplateDto(toFormTemplate(dto))

    expect(Object.keys(back).sort()).toEqual(Object.keys(dto).sort())
    expect({ ...back, fields: [] }).toEqual({ ...dto, fields: [] })
    expect(back.fields).toHaveLength(dto.fields.length)
    for (const node of dto.fields) expect(back.fields.find((n) => n.id === node.id)).toEqual(node)
  })

  it('sends back the other flag values: archived template, user grid, title level, default date', () => {
    const labels = { fr: 'F', en: 'E' }
    const locks = {
      lockLabels: true,
      lockRequired: true,
      lockChoiceValues: true,
      lockMaxLength: true,
      lockMinValue: true,
      lockMaxValue: true,
    }
    const dto = {
      id: 't2',
      name: 'T2',
      isArchived: true,
      isSystem: false,
      clientLink: 'MANDATORY' as const,
      documentDate: 'SET_BY_USER' as const,
      documentStatus: 'USE_DRAFT' as const,
      documentDateLabels: labels,
      preventShortcut: true,
      createdOn: '2024-03-01T20:00:00.000Z',
      modifiedOn: '2024-03-02T20:00:00.000Z',
      fields: [
        { id: 'g1', controlType: 'grid', columnCount: 3, order: 0, parentId: 'c0', isSystem: false },
        {
          id: 'title',
          controlType: 'title',
          parentId: 'g1',
          order: 0,
          isSystem: true,
          labels,
          ...locks,
          headerLevel: 3,
        },
        {
          id: 'date',
          controlType: 'date',
          parentId: 'g1',
          order: 1,
          isSystem: false,
          labels,
          ...locks,
          required: true,
          minValue: null,
          maxValue: null,
          useCurrentDateAsDefaultValue: true,
        },
      ],
    }
    const back = toFormTemplateDto(toFormTemplate(dto))

    expect({ ...back, fields: [] }).toEqual({ ...dto, fields: [] })
    for (const node of dto.fields) expect(back.fields.find((n) => n.id === node.id)).toEqual(node)
  })

  it('reads a label that is not a string as empty', () => {
    const dto = {
      ...seedFormTemplates[0],
      fields: [
        { id: 'g1', controlType: 'grid', columnCount: 1, order: 0, parentId: 'c0', isSystem: false },
        {
          id: 'table',
          controlType: 'table',
          parentId: 'g1',
          order: 0,
          isSystem: false,
          columns: [{ id: 'k', label: { fr: 'x' }, width: 1, isArchived: false }],
          lines: [{ id: 'l', label: 3, isArchived: false }],
        },
      ],
    }
    const table = toFormTemplate(dto).grids[0].fields[0]
    expect(table.controlType === 'table' && [table.columns[0].label, table.lines[0].label]).toEqual(['', ''])
  })

  it('reads missing labels as empty and a list that is not an array as empty', () => {
    const dto = {
      ...seedFormTemplates[0],
      documentDateLabels: undefined,
      fields: [
        { id: 'g1', controlType: 'grid', columnCount: 1, order: 0, parentId: 'c0', isSystem: false },
        { id: 'list', controlType: 'radio-list', parentId: 'g1', order: 0, labels: { fr: 'F' }, choices: 'oops' },
        { id: 'table', controlType: 'table', parentId: 'g1', order: 1, columns: null, lines: {} },
        { id: 'check', controlType: 'checkbox', parentId: 'g1', order: 2 },
      ],
    } as unknown as Parameters<typeof toFormTemplate>[0]
    const template = toFormTemplate(dto)
    const fields = fieldsById(template)
    const list = fields.get('list')
    const table = fields.get('table')

    expect(template.documentDateLabels).toEqual({ fr: '', en: '' })
    expect(list).toMatchObject({ labels: { fr: 'F', en: '' }, choices: [] })
    expect(table).toMatchObject({ columns: [], lines: [] })
    expect(fields.get('check')?.labels).toEqual({ fr: '', en: '' })
  })

  it('keeps a node without parent out of the grids and sends it back', () => {
    const orphan = { id: 'orphan', controlType: 'input', order: 0 }
    const template = toFormTemplate({ ...meetingTemplate, fields: [...meetingTemplate.fields, orphan] })
    expect(fieldsById(template).has('orphan')).toBe(false)
    expect(toFormTemplateDto(template).fields.find((node) => node.id === 'orphan')).toEqual(orphan)
  })

  // Unknown attributes only: a known one leaking would survive a control type change in the editor.
  it('keeps only unknown attributes in every passthrough', () => {
    const legacy = { legacy: 'x' }
    const node = (id: string, controlType: string, extra: Record<string, unknown> = {}) => ({
      id,
      controlType,
      isSystem: false,
      labels: { fr: 'F', en: 'E' },
      order: 0,
      parentId: 'g1',
      ...legacy,
      ...extra,
    })
    const choices = [{ id: 'a', labels: { fr: 'A', en: 'A' }, isArchived: true, isSystem: true, ...legacy }]
    const dto = {
      id: 't1',
      name: 'T',
      isArchived: true,
      isSystem: false,
      clientLink: 'MANDATORY' as const,
      documentDate: 'SET_BY_USER' as const,
      documentStatus: 'USE_DRAFT' as const,
      documentDateLabels: { fr: 'F', en: 'E' },
      preventShortcut: false,
      createdOn: '2024-03-01T20:00:00.000Z',
      modifiedOn: '2024-03-02T20:00:00.000Z',
      ...legacy,
      fields: [
        { id: 'g1', controlType: 'grid', columnCount: 1, order: 0, parentId: 'c0', isSystem: false, ...legacy },
        node('input', 'input', { required: true, maxLength: 5 }),
        node('textarea', 'textarea', { required: true, maxLength: 5, minHeight: 100 }),
        node('rich', 'rich-text', { required: true, minHeight: 100 }),
        node('checkbox', 'checkbox'),
        node('checks', 'checkbox-list', { required: true, choices }),
        node('radios', 'radio-list', { required: true, choices }),
        node('combo', 'combobox', { required: true, choices }),
        node('date', 'date', {
          required: true,
          minValue: '2020-01-01T00:00:00.000Z',
          maxValue: '2030-01-01T00:00:00.000Z',
          useCurrentDateAsDefaultValue: true,
        }),
        node('title', 'title', { headerLevel: 2 }),
        node('paragraph', 'paragraph'),
        node('address', 'address', { required: true }),
        node('table', 'table', {
          columns: [{ id: 'k', label: 'K', width: 100, isArchived: true, ...legacy }],
          lines: [{ id: 'l', label: 'L', isArchived: true, ...legacy }],
        }),
      ],
    }

    const template = toFormTemplate(dto)
    expect(template.passthrough).toEqual(legacy)
    expect(template.grids[0].passthrough).toEqual(legacy)
    const fields = template.grids[0].fields
    expect(fields).toHaveLength(12)
    for (const field of fields) expect(field.passthrough, field.id).toEqual(legacy)
    for (const field of fields) {
      if ('choices' in field) for (const choice of field.choices) expect(choice.passthrough).toEqual(legacy)
      if (field.controlType === 'table') {
        expect(field.columns[0].passthrough).toEqual(legacy)
        expect(field.lines[0].passthrough).toEqual(legacy)
      }
    }
  })

  describe('a template of the old editor (step 15.4)', () => {
    const template = toFormTemplate(legacyTemplate)
    const back = toFormTemplateDto(template)
    const repeated = legacyTemplate.fields.filter((node) => node.id === 'c31')

    it('reads string title levels as numbers, paragraph HTML and choice values as stored', () => {
      const fields = template.grids.flatMap((grid) => grid.fields)
      expect(fields.flatMap((field) => (field.controlType === 'title' ? [field.headerLevel] : []))).toEqual([
        2, 3, 4, 1,
      ])
      expect(fieldsById(template).get('c3')?.labels.fr).toBe(
        '<p>Remplir avec le participant.<br>Une fois par mois.</p>',
      )
      expect(back.fields.find((node) => node.id === 'c8')?.choices).toMatchObject(
        legacyTemplate.fields.find((node) => node.id === 'c8')!.choices as object[],
      )
      expect(back).toMatchObject({ isSystem: false })
      expect(Object.keys(back).toSorted()).toEqual([...Object.keys(legacyTemplate), 'preventShortcut'].toSorted())
    })

    it('puts a node without order last in its section, as the old app', () => {
      expect(template.grids.map((grid) => grid.fields.map((field) => field.id))).toEqual([
        ['c2', 'c3', 'c4'],
        ['c7', 'c8', 'c9'],
        ['c11', 'c12'],
        ['c19', 'c20', 'c31'],
      ])
    })

    it('models the last node of a repeated id only, and sends the shadowed one back before it, unchanged', () => {
      expect(fieldsById(template).get('c31')?.controlType).toBe('radio-list')
      const sent = back.fields.filter((node) => node.id === 'c31')
      expect(sent).toHaveLength(2)
      expect(sent[0]).toEqual(repeated[0])
      expect(sent[1]).toMatchObject({ controlType: 'radio-list', parentId: 'c18', order: 2 })
      expect(effectiveNodes(back.fields).find((node) => node.id === 'c31')).toBe(sent[1])
      expect(toFormTemplate(back)).toEqual(template)
    })
  })
})
