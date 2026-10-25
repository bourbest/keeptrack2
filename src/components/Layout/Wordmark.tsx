import { Box } from '@mui/material'

// The logo as text: Poppins 800 from the @font-face in index.html (shared with the boot splash), untranslated.
// "Keep" is the logo navy, which vanishes on the dark scheme's surfaces, so it turns white there.
const Wordmark = () => (
  <Box component="span" sx={{ font: "800 1.375rem/1 'Poppins', sans-serif", letterSpacing: '-0.01em' }}>
    <Box
      component="span"
      sx={(theme) => ({
        color: theme.vars.palette.legacy.navy,
        ...theme.applyStyles('dark', { color: theme.vars.palette.common.white }),
      })}
    >
      Keep
    </Box>
    <Box component="span" sx={{ color: 'legacy.green' }}>
      Track
    </Box>
  </Box>
)

export default Wordmark
