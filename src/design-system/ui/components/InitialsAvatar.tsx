import { Avatar, AvatarProps, styled } from '@mui/material'
import { accentColor, schemePalette } from '../theme/vars'
import { StrongValue } from '../typography'

/** First letters of the first/last name, e.g. "Jane Merchant" → "JM". */
const initials = (firstName: string, lastName: string) => `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase()

export interface InitialsAvatarProps extends Omit<AvatarProps, 'children'> {
  firstName: string
  lastName: string
}

// Splash "baby blue" background (the mockup's `bg-secondary` avatar) with white
// bold initials (from the StrongValue role). Splash is `secondary` in light and moves
// to `primary` in dark; `palette.accent` is that swap resolved once, so both schemes
// land on #08ABF0 from a single token.
const Root = styled(Avatar)(({ theme }) => ({
  backgroundColor: accentColor(theme).main,
  color: schemePalette(theme).common.white,
}))

/**
 * An Avatar showing a person's initials on the brand color — the shared
 * identity chip used by the profile menu (trigger + header) and anywhere a
 * user is represented by their initials. Defaults to MUI's 40px Avatar; size it
 * with `sx` width/height. Ring/shadow are left to the caller (via `styled` or
 * `sx`) so the same chip can be a plain header avatar or a ringed trigger.
 */
const InitialsAvatar = ({ firstName, lastName, ...props }: InitialsAvatarProps) => (
  <Root {...props}>
    <StrongValue sx={{ color: 'inherit' }}>{initials(firstName, lastName)}</StrongValue>
  </Root>
)

export default InitialsAvatar
