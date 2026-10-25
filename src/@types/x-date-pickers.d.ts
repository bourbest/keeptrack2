// Without the adapter's declarations `PickerValidDate` degrades to `any`, and the app
// no longer imports it anywhere now that the library mounts the LocalizationProvider.
import type {} from '@mui/x-date-pickers/AdapterDateFns'
