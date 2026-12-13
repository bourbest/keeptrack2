import type { Permission } from '@keeptrack/shared/roles'
import { usePermissions } from '@src/components/Auth/usePermissions'
import { useGetFormShortcuts } from '@src/api/form-shortcut-api'
import { accountPaths } from '@src/containers/Accounts/account-paths'
import { clientPaths } from '@src/containers/Clients/client-paths'
import { dashboardPaths } from '@src/containers/Dashboard/dashboard-paths'
import { documentPaths } from '@src/containers/Documents/document-paths'
import { formShortcutPaths } from '@src/containers/FormShortcuts/form-shortcut-paths'
import { formTemplatePaths } from '@src/containers/FormTemplates/form-template-paths'
import { purgePaths } from '@src/containers/Purge/purge-paths'
import { reportPaths } from '@src/containers/Reports/report-paths'
import {
  ChartColumn,
  FilePen,
  FileStack,
  LayoutDashboard,
  Trash2,
  UserCog,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

export interface NavItem {
  /** Defaults to `to`; two shortcuts may open the same template. */
  id?: string
  to: string
  label: string
  icon: LucideIcon
  /** Shown only with this permission; the route has the same guard. */
  permission?: Permission
  /** Also in the app bar, from `md`: one click instead of two. */
  inAppBar?: boolean
}

export interface NavSection {
  id: string
  /** Omitted for the first, untitled section. */
  title?: string
  items: NavItem[]
}

/** The current page's entry: the dashboard on its exact path, the others on their subtree. */
export const isNavItemSelected = (to: string, pathname: string) =>
  to === dashboardPaths.home() ? pathname === to : pathname.startsWith(to)

/** The drawer's sections, keeping only the links the user may open; a section left empty is hidden. */
export const useNavSections = (): NavSection[] => {
  const { t, i18n } = useTranslation()
  const { hasPermission } = usePermissions()
  // Every account, in the server's order; the section is left out while loading or after an error.
  const { data: shortcuts } = useGetFormShortcuts()
  const language = i18n.resolvedLanguage === 'en' ? 'en' : 'fr'

  return useMemo<NavSection[]>(() => {
    const sections: NavSection[] = [
      {
        id: 'main',
        items: [
          { to: dashboardPaths.home(), label: t('menus.dashboard'), icon: LayoutDashboard, inAppBar: true },
          {
            to: clientPaths.list(),
            label: t('menus.clients'),
            icon: Users,
            permission: 'clientFiles.access',
            inAppBar: true,
          },
          { to: reportPaths.generate(), label: t('menus.reports'), icon: ChartColumn, permission: 'reports.generate' },
        ],
      },
      {
        id: 'quickEntry',
        title: t('menus.quickEntry'),
        items: (shortcuts ?? []).map((shortcut) => ({
          id: shortcut.id,
          to: documentPaths.fill(shortcut.formTemplateId),
          label: shortcut.labels[language],
          icon: FilePen,
          inAppBar: true,
        })),
      },
      {
        id: 'administration',
        title: t('menus.administration'),
        items: [
          {
            to: formTemplatePaths.list(),
            label: t('menus.formTemplates'),
            icon: FileStack,
            permission: 'formTemplates.manage',
          },
          {
            to: formShortcutPaths.list(),
            label: t('menus.formShortcuts'),
            icon: Zap,
            permission: 'formTemplates.manage',
          },
          { to: accountPaths.list(), label: t('menus.accounts'), icon: UserCog, permission: 'accounts.manage' },
          { to: purgePaths.purge(), label: t('menus.purge'), icon: Trash2, permission: 'clientFiles.purge' },
        ],
      },
    ]

    return sections
      .map((section) => ({
        ...section,
        items: section.items.filter((item) => !item.permission || hasPermission(item.permission)),
      }))
      .filter((section) => section.items.length > 0)
  }, [t, hasPermission, shortcuts, language])
}
