import { keyframes } from '@mui/material'
import { defineMotion } from '../defineMotion'

/** Fade + 8px rise — content settling in without the content jumping. */
export const appear = defineMotion({
  kind: 'entrance',
  keyframes: keyframes`
    from {
      opacity: 0;
      transform: translateY(8px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  `,
  duration: 320,
  easing: 'ease-out',
})
