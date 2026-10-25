import { keyframes } from '@mui/material'
import { defineMotion } from '../defineMotion'

/** Fade + 8px slide left to right — content settling in without the content jumping. */
export const slide = defineMotion({
  kind: 'entrance',
  keyframes: keyframes`
    from {
      opacity: 0;
      transform: translateX(-8px);
    }
    to {
      opacity: 1;
      transform: translateX(0);
    }
  `,
  duration: 320,
  easing: 'ease-out',
})
