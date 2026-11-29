import { describe, expect, it } from 'vitest'
import { CLIENT_FORM_ID, EVOLUTIVE_NOTE_FORM_ID } from './system-forms'

describe('system form ids', () => {
  it('are distinct ObjectId hex strings', () => {
    expect(CLIENT_FORM_ID).toMatch(/^[0-9a-f]{24}$/)
    expect(EVOLUTIVE_NOTE_FORM_ID).toMatch(/^[0-9a-f]{24}$/)
    expect(CLIENT_FORM_ID).not.toBe(EVOLUTIVE_NOTE_FORM_ID)
  })
})
