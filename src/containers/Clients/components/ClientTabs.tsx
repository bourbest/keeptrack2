import { Tab, Tabs } from '@mui/material'
import { useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import { clientPaths } from '../client-paths'

const TABS = ['notes', 'documents', 'files'] as const

/** The file's content tabs, one route each. A tab link keeps the file's location state: its "back" stays. */
const ClientTabs = ({ clientId }: { clientId: string }) => {
  const { t } = useTranslation()
  const location = useLocation()
  const state: unknown = location.state
  const current = TABS.find((tab) => location.pathname === clientPaths[tab](clientId)) ?? false

  return (
    <Tabs value={current} variant="scrollable" sx={{ borderBottom: 1, borderColor: 'divider', mt: 4, mb: 3 }}>
      {TABS.map((tab) => (
        <Tab key={tab} value={tab} label={t(`clients.tabs.${tab}`)} href={clientPaths[tab](clientId)} state={state} />
      ))}
    </Tabs>
  )
}

export default ClientTabs
