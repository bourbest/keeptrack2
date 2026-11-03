import { z } from 'zod'
import { zObjectId } from './db/convert'

// Route schemas shared by the domain modules.

/** `/:id` (a malformed id answers 404, see `errors.ts`). */
export const idParams = z.object({ id: zObjectId })

/** A text that is not blank (stored as sent, untrimmed). */
export const requiredText = z.string().refine((value) => value.trim() !== '', 'required')
