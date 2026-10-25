/**
 * Boolean permission set. Ships empty by design — consuming apps fill it via
 * declaration merging (`declare module '@ds/ui'`), the same pattern MUI uses
 * for `BreakpointOverrides`. See user/SPEC.md.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- augmentation target, intentionally empty
export interface AppUserRights {}

/**
 * The authenticated user. Augmented by the consuming app with extra fields.
 * `id`, `name`, `firstName`, `lastName`, and `email` are guaranteed base
 * identity fields — every app resolves them (the AppBar shows the name + email
 * and builds the avatar initials from `firstName`/`lastName`), so they are
 * required here rather than left to augmentation. `name` stays as the freeform
 * display name; it may differ from `${firstName} ${lastName}`.
 */
export interface AppUser {
  id: string
  name: string
  firstName: string
  lastName: string
  email: string
  rights: AppUserRights
}

type BooleanKeys<T> = { [K in keyof T]-?: T[K] extends boolean ? K : never }[keyof T]

/**
 * Names of boolean permissions on `AppUserRights`. `never` until the app augments
 * `AppUserRights`, so `Guard` / `useCan`'s `permission` prop is unusable until then
 * — by design. Powers autocomplete on the access checks.
 */
export type PermissionName = BooleanKeys<AppUserRights>

/** Value carried by `UserContext`. */
export interface UserContextValue {
  /**
   * The authenticated user — always present. `UserProvider` gates its children
   * on a resolved user, so any component reading the context is guaranteed one.
   */
  user: AppUser
  /** App-supplied logout handler. Always present — the provider requires it. */
  logout: () => void
}
