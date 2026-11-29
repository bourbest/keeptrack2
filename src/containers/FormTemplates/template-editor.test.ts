import { toFormTemplate } from '@src/api/form-template-transform'
import { clientFormTemplate, meetingTemplate } from '@src/api/fixtures/form-templates'
import type { Choice, FormGrid } from '@src/types/form-template'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  addGrid,
  applyDrop,
  canMoveField,
  canRemoveField,
  canRemoveGrid,
  type DragSource,
  type DropEdge,
  type DropTarget,
  findNode,
  getDropIndex,
  insertField,
  moveField,
  moveGrid,
  newChoice,
  newColumn,
  newField,
  newLine,
  newNodeId,
  newTemplate,
  nextChoiceId,
  nextColumnId,
  nextLineId,
  removeField,
  removeGrid,
  selectionAfterRemoval,
} from './template-editor'

const client = toFormTemplate(clientFormTemplate)

/** Two sections: `g1` (a, b, c) and `g2` (d), plain fields. */
const sample = (): FormGrid[] => {
  const field = (id: string) => ({ ...newField('input', []), id })
  return [
    { id: 'g1', columnCount: 2, isSystem: false, fields: [field('a'), field('b'), field('c')] },
    { id: 'g2', columnCount: 1, isSystem: false, fields: [field('d')] },
  ]
}

const layout = (grids: FormGrid[]) => grids.map((grid) => `${grid.id}:${grid.fields.map((f) => f.id).join('')}`)

const choice = (id: string): Choice => ({ id, labels: { fr: id, en: id }, isArchived: false, isSystem: false })

describe('ids', () => {
  afterEach(() => vi.restoreAllMocks())

  it('draws again when the id is taken by a section or a field', () => {
    const grids = sample()
    grids[0].id = 'c00000000'
    grids[1].fields[0].id = 'c11111111'
    const fill = (byte: number) => ((array: Uint8Array) => array.fill(byte)) as never
    vi.spyOn(crypto, 'getRandomValues')
      .mockImplementationOnce(fill(0))
      .mockImplementationOnce(fill(1))
      .mockImplementationOnce(fill(2))
    expect(newNodeId(grids)).toBe('c22222222')
  })

  it('draws unique random node ids without dots', () => {
    const grids = sample()
    const ids = new Set(Array.from({ length: 200 }, () => newNodeId(grids)))
    expect(ids.size).toBe(200)
    for (const id of ids) expect(id).toMatch(/^c[0-9a-z]{8}$/)
  })

  it('never gives back the id of a removed field', () => {
    const grids = sample()
    const field = newField('input', grids)
    const added = insertField(grids, field, 'g1', 3)
    const again = newField('input', removeField(added, field.id))
    expect(again.id).not.toBe(field.id)
  })

  it('numbers choices, columns and lines after the highest', () => {
    expect(nextChoiceId([])).toBe('1')
    expect(nextChoiceId([choice('1'), choice('7'), choice('3')])).toBe('8')
    // Ids without a number (the client file's `M` / `F`) count as 0.
    expect(nextChoiceId([choice('M'), choice('F')])).toBe('1')
    // Only the digits at the end count, all of them.
    expect(nextChoiceId([choice('1b')])).toBe('1')
    expect(nextChoiceId([choice('12')])).toBe('13')
    expect(nextColumnId([])).toBe('c1')
    expect(nextColumnId([{ id: 'c1', label: '', width: null, isArchived: false }])).toBe('c2')
    expect(nextColumnId([{ id: 'col3', label: '', width: null, isArchived: false }])).toBe('c4')
    expect(nextLineId([{ id: 'L2', label: '', isArchived: false }])).toBe('L3')
  })

  it('gives a new column and a new line the old defaults', () => {
    expect(newColumn([{ id: 'c3', label: 'x', width: 10, isArchived: false }])).toEqual({
      id: 'c4',
      label: 'nouvelle',
      width: null,
      isArchived: false,
    })
    expect(newLine([{ id: 'L2', label: 'x', isArchived: false }])).toEqual({
      id: 'L3',
      label: 'Nouveau',
      isArchived: false,
    })
  })

  it('numbers the labels of a new choice', () => {
    expect(newChoice([choice('1'), choice('2')])).toEqual({
      id: '3',
      labels: { fr: 'nouveau choix 3', en: 'new choice 3' },
      isArchived: false,
      isSystem: false,
    })
  })
})

describe('newField / newTemplate', () => {
  it('gives the old defaults', () => {
    const combobox = newField('combobox', [])
    expect(combobox).toMatchObject({
      labels: { fr: 'Nouveau champ', en: 'New field' },
      required: false,
      isSystem: false,
      lockLabels: false,
    })
    expect('choices' in combobox && combobox.choices.map((c) => [c.id, c.labels.fr])).toEqual([
      ['1', 'Pommes'],
      ['2', 'Bananes'],
      ['3', 'Oranges'],
    ])
    expect(newField('textarea', [])).toMatchObject({ maxLength: null, minHeight: 200 })
    expect(newField('title', [])).toMatchObject({ headerLevel: 1 })
    expect(newField('date', [])).toMatchObject({ minValue: null, maxValue: null, useCurrentDateAsDefaultValue: false })
    const table = newField('table', [])
    expect(table.labels).toEqual({ fr: '', en: '' })
    expect('columns' in table && table.columns.map((c) => [c.id, c.width])).toEqual([
      ['c1', 100],
      ['c2', 100],
    ])
  })

  it('gives each control type exactly its own properties', () => {
    const base = {
      id: expect.any(String) as string,
      labels: { fr: 'Nouveau champ', en: 'New field' },
      isSystem: false,
      lockLabels: false,
      lockRequired: false,
      lockChoiceValues: false,
      lockMaxLength: false,
      lockMinValue: false,
      lockMaxValue: false,
    }
    expect(newField('input', [])).toEqual({ ...base, controlType: 'input', required: false, maxLength: null })
    expect(newField('textarea', [])).toEqual({
      ...base,
      controlType: 'textarea',
      required: false,
      maxLength: null,
      minHeight: 200,
    })
    expect(newField('rich-text', [])).toEqual({ ...base, controlType: 'rich-text', required: false, minHeight: 200 })
    expect(newField('checkbox', [])).toEqual({ ...base, controlType: 'checkbox' })
    expect(newField('paragraph', [])).toEqual({ ...base, controlType: 'paragraph' })
    expect(newField('address', [])).toEqual({ ...base, controlType: 'address', required: false })
    expect(newField('title', [])).toEqual({ ...base, controlType: 'title', headerLevel: 1 })
    const choices = [
      { id: '1', labels: { fr: 'Pommes', en: 'Apples' }, isArchived: false, isSystem: false },
      { id: '2', labels: { fr: 'Bananes', en: 'Bananas' }, isArchived: false, isSystem: false },
      { id: '3', labels: { fr: 'Oranges', en: 'Oranges' }, isArchived: false, isSystem: false },
    ]
    for (const controlType of ['checkbox-list', 'radio-list', 'combobox'] as const)
      expect(newField(controlType, [])).toEqual({ ...base, controlType, required: false, choices })
    expect(newField('date', [])).toEqual({
      ...base,
      controlType: 'date',
      required: false,
      minValue: null,
      maxValue: null,
      useCurrentDateAsDefaultValue: false,
    })
    expect(newField('table', [])).toEqual({
      ...base,
      controlType: 'table',
      labels: { fr: '', en: '' },
      columns: [
        { id: 'c1', label: 'titre colonne 1', width: 100, isArchived: false },
        { id: 'c2', label: 'titre colonne 2', width: 100, isArchived: false },
      ],
      lines: [
        { id: 'L1', label: 'ligne 1', isArchived: false },
        { id: 'L2', label: 'ligne 2', isArchived: false },
      ],
    })
  })

  it('creates a linked template without draft, one section', () => {
    const template = newTemplate('Nouveau formulaire')
    expect(template).toMatchObject({
      name: 'Nouveau formulaire',
      isArchived: false,
      isSystem: false,
      preventShortcut: false,
      clientLink: 'mandatory',
      usesDraft: false,
      documentDate: 'entered',
      documentDateLabels: { fr: 'Date de création', en: 'Create date' },
    })
    expect(template.grids).toHaveLength(1)
    expect(template.grids[0]).toMatchObject({ columnCount: 1, fields: [] })
  })
})

describe('field operations', () => {
  it('inserts at the drop index', () => {
    const field = { ...newField('date', []), id: 'x' }
    expect(layout(insertField(sample(), field, 'g1', 1))).toEqual(['g1:axbc', 'g2:d'])
    expect(layout(insertField(sample(), field, 'g2', 99))).toEqual(['g1:abc', 'g2:dx'])
  })

  it('moves within a section, the index counted once the field is out', () => {
    expect(layout(moveField(sample(), 'a', 'g1', 2))).toEqual(['g1:bca', 'g2:d'])
    expect(layout(moveField(sample(), 'c', 'g1', 0))).toEqual(['g1:cab', 'g2:d'])
  })

  it('moves to another section, empty ones included', () => {
    expect(layout(moveField(sample(), 'b', 'g2', 0))).toEqual(['g1:ac', 'g2:bd'])
    const withEmpty = [...sample(), { id: 'g3', columnCount: 1 as const, isSystem: false, fields: [] }]
    expect(layout(moveField(withEmpty, 'a', 'g3', 0))).toEqual(['g1:bc', 'g2:d', 'g3:a'])
  })

  it('leaves system fields in place', () => {
    const grids = client.grids
    const system = grids.flatMap((grid) => grid.fields).find((field) => field.isSystem)!
    const other = grids.find((grid) => !grid.fields.includes(system))!
    expect(layout(moveField(grids, system.id, other.id, 0))).toEqual(layout(grids))
  })

  it('leaves the fields in place when the target section is unknown', () => {
    expect(layout(moveField(sample(), 'a', 'nope', 0))).toEqual(layout(sample()))
  })

  it('keeps system fields from moving or being removed', () => {
    const system = { ...newField('input', []), isSystem: true }
    const plain = newField('input', [])
    expect(canMoveField(system)).toBe(false)
    expect(canMoveField(plain)).toBe(true)
    expect(canRemoveField(system)).toBe(false)
    expect(canRemoveField(plain)).toBe(true)
  })

  it('removes a field', () => {
    expect(layout(removeField(sample(), 'b'))).toEqual(['g1:ac', 'g2:d'])
  })

  it('selects a neighbour after a removal', () => {
    expect(selectionAfterRemoval(sample(), 'b')).toBe('c')
    expect(selectionAfterRemoval(sample(), 'c')).toBe('b')
    expect(selectionAfterRemoval(sample(), 'd')).toBe('g2')
    expect(selectionAfterRemoval(sample(), 'g1')).toBeUndefined()
    expect(selectionAfterRemoval(sample(), 'nope')).toBeUndefined()
  })
})

describe('section operations', () => {
  it('adds an empty one-column section at the end', () => {
    const grids = addGrid(sample())
    expect(grids).toHaveLength(3)
    expect(grids[2]).toMatchObject({ columnCount: 1, fields: [], isSystem: false })
  })

  it('removes a section with its content, unless it holds a system field', () => {
    expect(layout(removeGrid(sample(), 'g1'))).toEqual(['g2:d'])
    expect(layout(removeGrid(sample(), 'g2'))).toEqual(['g1:abc'])
    expect(layout(removeGrid(sample(), 'nope'))).toEqual(['g1:abc', 'g2:d'])
    const systemGrid = client.grids.find((grid) => grid.fields.some((field) => field.isSystem))!
    expect(canRemoveGrid(systemGrid)).toBe(false)
    expect(removeGrid(client.grids, systemGrid.id)).toHaveLength(client.grids.length)
  })

  it('moves a section', () => {
    expect(layout(moveGrid(sample(), 'g1', 1))).toEqual(['g2:d', 'g1:abc'])
    expect(layout(moveGrid(sample(), 'g2', 0))).toEqual(['g2:d', 'g1:abc'])
    expect(layout(moveGrid(sample(), 'nope', 0))).toEqual(['g1:abc', 'g2:d'])
  })
})

describe('findNode', () => {
  it('gives the react-hook-form path', () => {
    expect(findNode(sample(), 'g2')).toMatchObject({ kind: 'grid', path: 'grids.1' })
    expect(findNode(sample(), 'c')).toMatchObject({ kind: 'field', path: 'grids.0.fields.2', gridIndex: 0 })
    expect(findNode(sample(), 'zz')).toBeUndefined()
  })

  it('finds every node of a seed template', () => {
    const meeting = toFormTemplate(meetingTemplate)
    for (const grid of meeting.grids) {
      expect(findNode(meeting.grids, grid.id)?.kind).toBe('grid')
      for (const field of grid.fields) expect(findNode(meeting.grids, field.id)?.kind).toBe('field')
    }
  })
})

describe('getDropIndex', () => {
  const [grid] = sample()

  it('drops before or after the target field', () => {
    expect(getDropIndex(grid, undefined, 'b', 'top')).toBe(1)
    expect(getDropIndex(grid, undefined, 'b', 'left')).toBe(1)
    expect(getDropIndex(grid, undefined, 'b', 'bottom')).toBe(2)
    expect(getDropIndex(grid, undefined, 'b', 'right')).toBe(2)
  })

  it('drops at the end on the section body', () => {
    expect(getDropIndex(grid, undefined, undefined, null)).toBe(3)
    expect(getDropIndex(grid, 'a', undefined, null)).toBe(2)
  })

  it('counts without the moved field', () => {
    // a after c: c is at 1 once a is out, after it → 2, i.e. the end.
    expect(layout(moveField(sample(), 'a', 'g1', getDropIndex(grid, 'a', 'c', 'bottom')))).toEqual(['g1:bca', 'g2:d'])
    expect(layout(moveField(sample(), 'c', 'g1', getDropIndex(grid, 'c', 'a', 'left')))).toEqual(['g1:cab', 'g2:d'])
  })
})

describe('applyDrop', () => {
  const drop = (source: DragSource, target: DropTarget, edge: DropEdge | null = null, grids = sample()) =>
    applyDrop(grids, source, target, edge)

  it('copies a palette tile where it is dropped and selects it', () => {
    const result = drop(
      { kind: 'palette', controlType: 'date' },
      { kind: 'field', fieldId: 'b', gridId: 'g1' },
      'left',
    )!
    expect(result.grids[0].fields.map((field) => field.controlType === 'date')).toEqual([false, true, false, false])
    expect(result.selectedId).toBe(result.grids[0].fields[1].id)
  })

  it('drops on the end of a section whatever field its target carries', () => {
    const target = { kind: 'section', gridId: 'g1', fieldId: 'a' } as DropTarget
    const result = drop({ kind: 'palette', controlType: 'date' }, target, 'left')!
    expect(result.grids[0].fields.map((field) => field.controlType === 'date')).toEqual([false, false, false, true])
  })

  it('moves a field before or after another, or to the end of a section', () => {
    const move = (fieldId: string, target: DropTarget, edge: DropEdge | null) =>
      layout(drop({ kind: 'field', fieldId }, target, edge)!.grids)
    expect(move('a', { kind: 'field', fieldId: 'c', gridId: 'g1' }, 'right')).toEqual(['g1:bca', 'g2:d'])
    expect(move('d', { kind: 'field', fieldId: 'a', gridId: 'g1' }, 'left')).toEqual(['g1:dabc', 'g2:'])
    expect(move('a', { kind: 'section', gridId: 'g2' }, null)).toEqual(['g1:bc', 'g2:da'])
  })

  it('moves a section before or after another', () => {
    const grids = addGrid(sample())
    const third = grids[2].id
    const move = (gridId: string, target: string, edge: DropEdge) =>
      drop({ kind: 'section', gridId }, { kind: 'section', gridId: target }, edge, grids)!.grids.map((g) => g.id)
    expect(move(third, 'g1', 'top')).toEqual([third, 'g1', 'g2'])
    expect(move('g1', 'g2', 'bottom')).toEqual(['g2', 'g1', third])
    expect(move('g1', third, 'top')).toEqual(['g2', 'g1', third])
  })

  it('ignores drops that change nothing allowed', () => {
    expect(drop({ kind: 'field', fieldId: 'a' }, { kind: 'field', fieldId: 'a', gridId: 'g1' }, 'top')).toBeUndefined()
    expect(
      drop({ kind: 'section', gridId: 'g1' }, { kind: 'field', fieldId: 'd', gridId: 'g2' }, 'top'),
    ).toBeUndefined()
    expect(drop({ kind: 'section', gridId: 'g1' }, { kind: 'section', gridId: 'g1' }, 'bottom')).toBeUndefined()
    expect(drop({ kind: 'palette', controlType: 'date' }, { kind: 'section', gridId: 'nope' })).toBeUndefined()
    expect(drop({ kind: 'field', fieldId: 'a' }, { kind: 'section', gridId: 'nope' })).toBeUndefined()
    const system = client.grids.flatMap((grid) => grid.fields).find((field) => field.isSystem)!
    const target = { kind: 'section' as const, gridId: client.grids[0].id }
    expect(drop({ kind: 'field', fieldId: system.id }, target, null, client.grids)).toBeUndefined()
  })
})
