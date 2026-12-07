import { findUserById } from "../Model/DLE-Model/dle-user-model.js";
import {
  getUserPortalAccess,
  userHasPortalPermission,
} from "../Model/DLE-Model/portal-rbac-model.js";
import { isUserMasterAdmin } from "../Utils/userRoles.js";
import { resolveJwtUserId } from "../Utils/requestUser.js";

const denyPortalPermission = (res, permissionKey) =>
  res.status(403).json({
    success: false,
    message: "You do not have permission for this portal action.",
    required_permission: permissionKey,
  });

export const applyPortalAccess = async (req) => {
  if (req.portalAccessReady) return req;
  const userId = resolveJwtUserId(req);
  if (!userId) {
    req.portalPermissionKeys = [];
    req.portalRoleKinds = [];
    req.portalSeesAllData = false;
    req.portalCanManageAll = false;
    req.portalSkipsPunchIn = false;
    req.portalAccessReady = true;
    return req;
  }

  let companyId =
    req.portalPermissionCompanyId ||
    req.query?.company_id ||
    req.body?.company_id ||
    req.user?.company_id ||
    req.user?.companyId;

  if (!companyId) {
    const user = await findUserById(userId);
    companyId = user?.company_id;
  }

  const access = await getUserPortalAccess(userId, companyId);
  req.portalPermissionKeys = access.keys;
  req.portalRoleKinds = access.kinds;
  req.portalSeesAllData = access.seesAll;
  req.portalCanManageAll = access.canManageAll;
  req.portalSkipsPunchIn = access.skipsPunchIn;
  req.portalPermissionCompanyId = companyId ? String(companyId).trim() : null;
  req.portalAccessReady = true;
  return req;
};

const loadPermissionKeysForRequest = async (req) => {
  if (!req.portalAccessReady) await applyPortalAccess(req);
  return req.portalPermissionKeys || [];
};

/** Load portal permission keys onto req when JWT is present. */
export const loadPortalPermissions = async (req, _res, next) => {
  try {
    await applyPortalAccess(req);
    return next();
  } catch (error) {
    console.error("LOAD PORTAL PERMISSIONS ERROR:", error);
    req.portalPermissionKeys = [];
    req.portalRoleKinds = [];
    req.portalSeesAllData = false;
    req.portalCanManageAll = false;
    req.portalSkipsPunchIn = false;
    req.portalAccessReady = true;
    return next();
  }
};

/**
 * If request has JWT, require portal permission.
 * Without JWT, allow legacy company_id-only portal calls.
 */
export const requirePortalPermission =
  (permissionKey) => async (req, res, next) => {
    const userId = resolveJwtUserId(req);
    if (!userId) return next();

    const user = await findUserById(userId);
    if (isUserMasterAdmin(user)) return next();

    const keys = await loadPermissionKeysForRequest(req);

    if (!userHasPortalPermission(keys, permissionKey)) {
      return denyPortalPermission(res, permissionKey);
    }

    return next();
  };

/** JWT user must hold at least one of the given portal permissions (DLE admin bypass). */
export const requireAnyPortalPermission =
  (permissionKeys = []) => async (req, res, next) => {
    const userId = resolveJwtUserId(req);
    if (!userId) return next();

    const user = await findUserById(userId);
    if (isUserMasterAdmin(user)) return next();

    const keys = await loadPermissionKeysForRequest(req);
    const required = (permissionKeys || []).filter(Boolean);
    if (!required.length) return next();

    const allowed = required.some((key) => userHasPortalPermission(keys, key));
    if (!allowed) {
      return denyPortalPermission(res, required.join(" | "));
    }

    return next();
  };
