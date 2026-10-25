import { Tab, Tabs } from '@mui/material'
import type { DataGridPageTab } from './types'

export interface DataGridPageTabsProps {
  tabs: DataGridPageTab[]
  /** The active tab value — always derived from the URL filter field. */
  value: string
  onChange: (value: string) => void
}

/**
 * Filter tabs row: pure filter UI (no tab panels, no content swap). A bottom
 * divider separates it from the grid. The active tab is driven by the URL, so
 * the back button, shared links, and preference restore move the highlight.
 */
export const DataGridPageTabs = ({ tabs, value, onChange }: DataGridPageTabsProps) => {
  // If the URL value isn't among the tabs, select nothing (avoids MUI's
  // out-of-range warning) rather than guessing.
  const known = tabs.some((tab) => tab.value === value)
  return (
    <Tabs
      value={known ? value : false}
      onChange={(_, next: string) => onChange(next)}
      variant="scrollable"
      scrollButtons="auto"
      allowScrollButtonsMobile
      sx={{ borderBottom: 1, borderColor: 'divider' }}
    >
      {tabs.map((tab) => (
        <Tab key={tab.value} value={tab.value} label={tab.label} />
      ))}
    </Tabs>
  )
}
