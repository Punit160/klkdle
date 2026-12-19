import { pages } from '../api/routes'
import {
  PORTAL_BIHAR_SSL_AMC_ADD,
  PORTAL_BIHAR_SSL_AMC_DASHBOARD,
  PORTAL_BIHAR_SSL_AMC_READ,
  PORTAL_BIHAR_LIGHT_AMC_ADD,
  PORTAL_BIHAR_LIGHT_AMC_READ,
  PORTAL_BIHAR_ULA_ADD,
  PORTAL_BIHAR_ULA_DASHBOARD,
  PORTAL_BIHAR_ULA_READ,
  PORTAL_UP_SSL_AMC_ADD,
  PORTAL_UP_SSL_AMC_DASHBOARD,
  PORTAL_UP_SSL_AMC_READ,
  PORTAL_UP_LIGHT_AMC_ADD,
  PORTAL_UP_LIGHT_AMC_READ,
  PORTAL_UP_KUSUMC_AMC_ADD,
  PORTAL_UP_KUSUMC_AMC_READ,
  PORTAL_UP_POWERPACK_AMC_ADD,
  PORTAL_UP_POWERPACK_AMC_READ,
  PORTAL_UP_OFFGRID_AMC_ADD,
  PORTAL_UP_OFFGRID_AMC_READ,
  PORTAL_UP_ONGRID_AMC_ADD,
  PORTAL_UP_ONGRID_AMC_READ,
  PORTAL_VLE_ADD,
  PORTAL_JAMMU_SRT_ADD,
  PORTAL_JAMMU_SRT_READ,
  PORTAL_JAMMU_PRE_ADD,
  PORTAL_JAMMU_PRE_READ,
} from '../constants/portalPermissions'
import { userCanAccessPortalModule } from './portalAccess'
import { userIsAdmin } from './userRoles'

/** Browser path → at least one of these portal permission keys is required. */
export const PAGE_PATH_PORTAL_PERMISSIONS = {
  [pages.bihar.amcDashboard]: [PORTAL_BIHAR_SSL_AMC_DASHBOARD, PORTAL_BIHAR_SSL_AMC_READ],
  [pages.bihar.assignAmc]: [PORTAL_BIHAR_SSL_AMC_READ],
  [pages.bihar.amcUpload]: [PORTAL_BIHAR_SSL_AMC_ADD],
  [pages.bihar.amcList]: [PORTAL_BIHAR_SSL_AMC_READ],
  [pages.bihar.amcDetails]: [PORTAL_BIHAR_SSL_AMC_READ],
  [pages.bihar.complaint]: [PORTAL_BIHAR_SSL_AMC_READ],
  [pages.bihar.complaints]: [PORTAL_BIHAR_SSL_AMC_READ],
  [pages.bihar.lightAmc]: [PORTAL_BIHAR_LIGHT_AMC_ADD],
  [pages.bihar.lightAmcList]: [PORTAL_BIHAR_LIGHT_AMC_READ],
  [pages.bihar.lightAmcDetails]: [PORTAL_BIHAR_LIGHT_AMC_READ],
  [pages.bihar.ulaForm]: [PORTAL_BIHAR_ULA_ADD],
  [pages.bihar.ulaList]: [PORTAL_BIHAR_ULA_READ],
  [pages.bihar.ulaDetails]: [PORTAL_BIHAR_ULA_READ],
  [pages.bihar.ulaDashboard]: [PORTAL_BIHAR_ULA_DASHBOARD],
  [pages.bihar.ulaInspection]: [PORTAL_BIHAR_ULA_ADD],
  [pages.bihar.ulaInspectionList]: [PORTAL_BIHAR_ULA_READ],
  [pages.bihar.ulaInspectionDetails]: [PORTAL_BIHAR_ULA_READ],
  [pages.bihar.ulaInspectionDashboard]: [PORTAL_BIHAR_ULA_DASHBOARD, PORTAL_BIHAR_ULA_READ],

  [pages.up.amcDashboard]: [PORTAL_UP_SSL_AMC_DASHBOARD, PORTAL_UP_SSL_AMC_READ],
  [pages.up.amcUpload]: [PORTAL_UP_SSL_AMC_ADD],
  [pages.up.amcList]: [PORTAL_UP_SSL_AMC_READ],
  [pages.up.amcDetails]: [PORTAL_UP_SSL_AMC_READ],
  [pages.up.lightAmc]: [PORTAL_UP_LIGHT_AMC_ADD],
  [pages.up.lightAmcList]: [PORTAL_UP_LIGHT_AMC_READ],
  [pages.up.lightAmcDetails]: [PORTAL_UP_LIGHT_AMC_READ],
  [pages.up.kusumcDashboard]: [PORTAL_UP_KUSUMC_AMC_READ],
  [pages.up.kusumcAmc]: [PORTAL_UP_KUSUMC_AMC_ADD],
  [pages.up.kusumcAmcList]: [PORTAL_UP_KUSUMC_AMC_READ],
  [pages.up.kusumcAmcDetails]: [PORTAL_UP_KUSUMC_AMC_READ],
  [pages.up.powerpackDashboard]: [PORTAL_UP_POWERPACK_AMC_READ],
  [pages.up.powerpackAmc]: [PORTAL_UP_POWERPACK_AMC_ADD],
  [pages.up.powerpackAmcList]: [PORTAL_UP_POWERPACK_AMC_READ],
  [pages.up.powerpackAmcDetails]: [PORTAL_UP_POWERPACK_AMC_READ],
  [pages.up.offgridDashboard]: [PORTAL_UP_OFFGRID_AMC_READ],
  [pages.up.offgridAmc]: [PORTAL_UP_OFFGRID_AMC_ADD],
  [pages.up.offgridAmcList]: [PORTAL_UP_OFFGRID_AMC_READ],
  [pages.up.offgridAmcDetails]: [PORTAL_UP_OFFGRID_AMC_READ],
  [pages.up.ongridDashboard]: [PORTAL_UP_ONGRID_AMC_READ],
  [pages.up.ongridAmc]: [PORTAL_UP_ONGRID_AMC_ADD],
  [pages.up.ongridAmcList]: [PORTAL_UP_ONGRID_AMC_READ],
  [pages.up.ongridAmcDetails]: [PORTAL_UP_ONGRID_AMC_READ],
  [pages.myTeam]: [PORTAL_VLE_ADD],
  [pages.jammu.srtDashboard]: [PORTAL_JAMMU_SRT_READ],
  [pages.jammu.srtAssign]: [PORTAL_JAMMU_SRT_READ],
  [pages.jammu.srtAssigned]: [PORTAL_JAMMU_SRT_READ],
  [pages.jammu.srtForm]: [PORTAL_JAMMU_SRT_ADD],
  [pages.jammu.srtList]: [PORTAL_JAMMU_SRT_READ],
  [pages.jammu.srtDetails]: [PORTAL_JAMMU_SRT_READ, PORTAL_JAMMU_SRT_ADD],
  [pages.jammu.preDashboard]: [PORTAL_JAMMU_PRE_READ],
  [pages.jammu.preForm]: [PORTAL_JAMMU_PRE_ADD],
  [pages.jammu.preList]: [PORTAL_JAMMU_PRE_READ],
  [pages.jammu.preDetails]: [PORTAL_JAMMU_PRE_READ, PORTAL_JAMMU_PRE_ADD],
}

const FIELD_PATH_PREFIXES = ['/bihar/', '/up/', '/jk/', '/jammu/']

export const userCanAccessPagePath = (user, path) => {
  const required = PAGE_PATH_PORTAL_PERMISSIONS[path]
  if (required?.length) return userCanAccessPortalModule(user, required)
  if (FIELD_PATH_PREFIXES.some((prefix) => String(path || '').startsWith(prefix))) {
    return userIsAdmin(user)
  }
  return true
}
