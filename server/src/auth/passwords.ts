import { getRounds, hash } from 'bcryptjs'
import { MIN_PASSWORD_LENGTH } from '@keeptrack/shared/passwords'

/**
 * bcrypt cost of every new hash. The old server hashed at 8: its hashes stay valid (the cost is in each hash) and are
 * raised on the next sign-in (`needsRehash`); it reads ours whatever the cost.
 */
export const BCRYPT_COST = 11

/** A stored hash below `BCRYPT_COST`, to replace once its password is known (a successful sign-in). */
export const needsRehash = (passwordHash: string) => getRounds(passwordHash) < BCRYPT_COST

/** Whether a new password is long enough (`MIN_PASSWORD_LENGTH`); never applied to an existing one. */
export const isLongEnough = (password: string) => password.length >= MIN_PASSWORD_LENGTH

/**
 * What a password change writes: the hash, and `passwordChangedOn`, which ends the account's other sessions at their
 * next recheck. Every write of a `passwordHash` goes through it, but the rehash of the same password on sign-in.
 */
export const passwordFields = async (password: string) => ({
  passwordHash: await hash(password, BCRYPT_COST),
  passwordChangedOn: new Date(),
})
