import { hash } from 'bcryptjs'

/** Same cost as the old server: its hashes stay valid, and it reads ours. */
export const BCRYPT_COST = 8

/**
 * What a password change writes: the hash, and `passwordChangedOn`, which ends the account's other sessions at their
 * next recheck. Every write of a `passwordHash` goes through it.
 */
export const passwordFields = async (password: string) => ({
  passwordHash: await hash(password, BCRYPT_COST),
  passwordChangedOn: new Date(),
})
