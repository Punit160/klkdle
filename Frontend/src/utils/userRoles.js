export const USER_ROLE_ADMIN = 1
export const USER_ROLE_DEFAULT = 2
export const USER_ROLE_VLE = 3

import { getEffectiveUserRole, getUser } from './auth'

export const userIsAdmin = (user) => {
  const role = user ? getEffectiveUserRole(user) : getEffectiveUserRole()
  return Number(role) === USER_ROLE_ADMIN
}

export const userIsDle = (user) => {
  const role = user ? getEffectiveUserRole(user) : getEffectiveUserRole()
  return Number(role) === USER_ROLE_DEFAULT
}

export const getSessionUser = () => getUser()

export const roleLabel = (role) => {
  const n = Number(role)
  if (n === USER_ROLE_ADMIN) return 'Admin'
  if (n === USER_ROLE_VLE) return 'VLE'
  if (n === USER_ROLE_DEFAULT) return 'DLE'
  return `Role ${n}`
}

export const getPortalRoleKinds = (user) => {
  const source = user || getUser()
  const list = source?.portal_role_kinds
  return Array.isArray(list) ? list.map((kind) => String(kind || '').toLowerCase()) : []
}

export const userSeesAllPortalData = (user) => {
  if (userIsAdmin(user)) return true
  const kinds = getPortalRoleKinds(user)
  return kinds.includes('manager') || kinds.includes('viewer')
}

export const userCanManageAllWork = (user) => {
  if (userIsAdmin(user)) return true
  return getPortalRoleKinds(user).includes('manager')
}

export const userCanUploadJammuPreSignature = (user) => userCanManageAllWork(user)

export const userSkipsFieldPunchIn = (user) => {
  if (userIsAdmin(user)) return true
  const kinds = getPortalRoleKinds(user)
  const office = kinds.includes('manager') || kinds.includes('viewer')
  return office && !kinds.includes('dle')
}

export const approvalStatusLabel = (status) => {
  const n = Number(status)
  if (n === 1) return 'Approved'
  if (n === 2) return 'Rejected'
  return 'Pending'
}
