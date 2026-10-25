import { Skeleton, Stack } from '@mui/material'

// The default `loadingContent` body: a generic, shape-agnostic skeleton shown
// while an open-then-load thunk or async `defaultValues` resolves. Pass a
// tailored skeleton via the `loadingContent` option to match the real body.
const DialogContentSkeleton = () => (
  <Stack spacing={1.5} sx={{ py: 1 }}>
    <Skeleton variant="text" width="80%" />
    <Skeleton variant="rounded" height={40} />
    <Skeleton variant="rounded" height={40} />
    <Skeleton variant="text" width="60%" />
  </Stack>
)

export default DialogContentSkeleton
