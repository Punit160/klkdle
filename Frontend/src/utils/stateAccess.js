import { pages } from '../api/routes'
import { userCanManagePortalAccess } from './portalAccess'
import { userCanAccessPagePath } from './portalModuleAccess'
import { userCanManageAllWork, userIsAdmin, userIsDle } from './userRoles'

const STATE_GROUPS = {
  bihar: ['bihar', 'br', '2'],
  up: ['up', 'uttar pradesh', 'uttar-pradesh', 'uttarpradesh', 'u.p.', '3'],
}

const normalize = (value = '') => String(value).trim().toLowerCase()

export const getUserStateValue = (user) =>
  user?.state ??
  user?.state_name ??
  user?.stateName ??
  user?.state_id ??
  user?.stateId ??
  ''

export const resolveUserStateKeys = (stateValue) => {
  const normalized = normalize(stateValue)

  if (!normalized) {
    return ['bihar', 'up']
  }

  const keys = Object.entries(STATE_GROUPS)
    .filter(([, aliases]) =>
      aliases.some((alias) => normalized === alias || normalized.includes(alias))
    )
    .map(([key]) => key)

  if (keys.length) return keys

  if (normalized.includes('bihar')) return ['bihar']
  if (normalized.includes('uttar') || normalized === 'up') return ['up']

  return ['bihar', 'up']
}

/** @deprecated Access is role-based; kept for callers that still pass stateKey. */
export const userHasStateAccess = (_user, _stateKey) => true

const filterMenuItemByPortal = (user, item) => {
  if (Array.isArray(item.dropdownMenu) && item.dropdownMenu.length) {
    const dropdownMenu = item.dropdownMenu.filter((sub) => {
      if (sub.managerOnly && !userCanManageAllWork(user)) return false
      return userCanAccessPagePath(user, sub.path)
    })
    if (!dropdownMenu.length) return null
    return { ...item, dropdownMenu }
  }

  if (item.path && item.path !== '#') {
    return userCanAccessPagePath(user, item.path) ? item : null
  }

  return item
}

/** Sidebar menu: portal permissions only (not user profile state). */
export const filterMenuByUserState = (menuList, user) => {
  return menuList
    .filter((group) => {
      if (group.id === 'account') return true
      if (group.id === 'portal') return userCanManagePortalAccess(user) || userIsAdmin(user)
      if (group.id === 'admin') return userIsAdmin(user)
      return group.id === 'bihar' || group.id === 'up' || group.id === 'jammu'
    })
    .map((group) => {
      if (group.id === 'account') {
        const items = (group.items || []).filter((item) => {
          if (item.dleOnly && !userIsDle(user) && !userIsAdmin(user)) return false
          return !item.path || userCanAccessPagePath(user, item.path)
        })
        return { ...group, items }
      }
      if (group.id !== 'bihar' && group.id !== 'up' && group.id !== 'jammu') return group
      const items = (group.items || [])
        .map((item) => filterMenuItemByPortal(user, item))
        .filter(Boolean)
      return items.length ? { ...group, items } : null
    })
    .filter(Boolean)
}

/** Hide Bihar / UP menu until user has an active punch-in session. */
export const filterMenuByPunchIn = (menuList, isPunchedIn) => {
  if (isPunchedIn) return menuList
  return menuList.filter((group) => group.id === 'account')
}

const stateHubConfig = {
  bihar: {
    title: 'Bihar Operations',
    items: [
      { label: 'SSL AMC Dashboard', path: pages.bihar.amcDashboard, desc: 'Documentation and field AMC overview' },
      { label: 'Assign AMC', path: pages.bihar.assignAmc, desc: 'Sites assigned to you for AMC' },
      { label: 'Upload AMC Data', path: pages.bihar.amcUpload, desc: 'Submit SSL AMC documents' },
      { label: 'Field AMC', path: pages.bihar.lightAmc, desc: 'Submit light AMC with GPS' },
      { label: 'ULA Dashboard', path: pages.bihar.ulaDashboard, desc: 'Your ULA work, or every site for admin' },
      { label: 'ULA Form', path: pages.bihar.ulaForm, desc: 'Submit Bihar ULA readings' },
      { label: 'ULA Site Inspection', path: pages.bihar.ulaInspection, desc: 'Inspect any Bihar ULA site' },
      { label: 'ULA Inspection Dashboard', path: pages.bihar.ulaInspectionDashboard, desc: 'Inspection counts, approval, and districts' },
      { label: 'ULA Inspection Table', path: pages.bihar.ulaInspectionList, desc: 'View site inspections and open a site' },
      { label: 'ULA Data', path: pages.bihar.ulaList, desc: 'View ULA submissions' },
    ],
  },
  up: {
    title: 'Uttar Pradesh Operations',
    items: [
      { label: 'AMC Dashboard', path: pages.up.amcDashboard, desc: 'Documentation overview and stats' },
      { label: 'Upload AMC Data', path: pages.up.amcUpload, desc: 'Submit SSL AMC documents' },
      { label: 'Field AMC', path: pages.up.lightAmc, desc: 'Submit light AMC with GPS' },
      { label: 'KUSUM-C Dashboard', path: pages.up.kusumcDashboard, desc: 'Pump visit counts, working status, and districts' },
      { label: 'KUSUM-C AMC', path: pages.up.kusumcAmc, desc: 'Submit KUSUM-C pump AMC with GPS' },
      { label: 'Power Pack Dashboard', path: pages.up.powerpackDashboard, desc: 'Power pack visit counts, working status, and districts' },
      { label: 'Power Pack AMC', path: pages.up.powerpackAmc, desc: 'Submit power pack AMC with GPS' },
      { label: 'Off Grid Dashboard', path: pages.up.offgridDashboard, desc: 'Off grid visit counts, working status, and districts' },
      { label: 'Off Grid AMC', path: pages.up.offgridAmc, desc: 'Submit off grid AMC with GPS' },
      { label: 'On Grid Dashboard', path: pages.up.ongridDashboard, desc: 'On grid visit counts, working status, and districts' },
      { label: 'On Grid AMC', path: pages.up.ongridAmc, desc: 'Submit on grid AMC with GPS' },
    ],
  },
  jammu: {
    title: 'J&K SRT',
    items: [
      { label: 'SRT dashboard', path: pages.jammu.srtDashboard, desc: 'Survey counts, approval, districts, and reports' },
      { label: 'Assign SRT sites', path: pages.jammu.srtAssign, desc: 'Assign installed sites to a DLE', managerOnly: true },
      { label: 'Assigned sites', path: pages.jammu.srtAssigned, desc: 'Sites assigned for J&K SRT survey' },
      { label: 'Do SRT survey', path: pages.jammu.srtForm, desc: 'Survey an installed site assigned to you' },
      { label: 'SRT surveys', path: pages.jammu.srtList, desc: 'View, export, and approve J&K SRT surveys' },
      { label: 'J&K SRT pre survey dashboard', path: pages.jammu.preDashboard, desc: 'Building pre survey counts and approval for Jammu and Kashmir' },
      { label: 'Do J&K SRT pre survey', path: pages.jammu.preForm, desc: 'Survey a government building in Jammu or Kashmir before installation' },
      { label: 'J&K SRT pre surveys', path: pages.jammu.preList, desc: 'View and approve J&K SRT pre surveys' },
    ],
  },
}

export const getStateHubSections = (user) => {
  return Object.keys(stateHubConfig)
    .map((key) => {
      const section = stateHubConfig[key]
      if (!section) return null
      const items = section.items.filter((item) => {
        if (item.managerOnly && !userCanManageAllWork(user)) return false
        return userCanAccessPagePath(user, item.path)
      })
      return items.length ? { ...section, items } : null
    })
    .filter(Boolean)
}

export const getStateLabel = (user) => {
  const keys = resolveUserStateKeys(getUserStateValue(user))
  if (keys.includes('bihar') && keys.includes('up')) return 'All States'
  if (keys.includes('bihar')) return 'Bihar'
  if (keys.includes('up')) return 'Uttar Pradesh'
  return user?.state || '—'
}

/** Punch-in / nav hint from portal permissions (not profile state). */
export const getFieldModulesPunchInLabel = (user) => {
  const titles = getStateHubSections(user).map((s) =>
    String(s.title || '').replace(/ Operations$/, '')
  )
  if (titles.length >= 2) return titles.join(' / ')
  if (titles.length === 1) return titles[0]
  return 'Field'
}
