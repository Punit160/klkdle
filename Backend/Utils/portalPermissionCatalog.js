/**

 * DLE app portal roles: View + Add per module.

 * Approve / external integration uses Portal API credentials (key + secret), not these keys.

 */

export const PORTAL_PERMISSION_CATALOG = [

  {

    key: "portal.rbac.manage",

    label: "Manage roles & access",

    module: "admin",

    description: "Create roles and assign users (this DLE portal).",

  },

  {

    key: "portal.api.credentials.manage",

    label: "Manage external API credentials",

    module: "admin",

    description: "Create API key and password for the other portal to access Node APIs.",

  },

  {

    key: "portal.bihar.ssl_amc.read",

    label: "Bihar SSL AMC — view",

    module: "bihar_amc",

    description: "View Bihar SSL AMC data in this app.",

  },

  {

    key: "portal.bihar.ssl_amc.dashboard",

    label: "Bihar SSL AMC — dashboard",

    module: "bihar_amc",

    description: "View Bihar SSL AMC dashboard (granted automatically with view access).",

  },

  {

    key: "portal.bihar.ssl_amc.add",

    label: "Bihar SSL AMC — add",

    module: "bihar_amc",

    description: "Add / upload Bihar SSL AMC data in this app.",

  },

  {

    key: "portal.up.ssl_amc.read",

    label: "UP SSL AMC — view",

    module: "up_amc",

    description: "View UP SSL AMC data in this app.",

  },

  {

    key: "portal.up.ssl_amc.dashboard",

    label: "UP SSL AMC — dashboard",

    module: "up_amc",

    description: "View UP SSL AMC dashboard (granted automatically with view access).",

  },

  {

    key: "portal.up.ssl_amc.add",

    label: "UP SSL AMC — add",

    module: "up_amc",

    description: "Add / upload UP SSL AMC data in this app.",

  },

  {

    key: "portal.bihar.light_amc.read",

    label: "Bihar field AMC — view",

    module: "bihar_light_amc",

    description: "View Bihar field AMC in this app.",

  },

  {

    key: "portal.bihar.light_amc.add",

    label: "Bihar field AMC — add",

    module: "bihar_light_amc",

    description: "Submit Bihar field AMC in this app.",

  },

  {

    key: "portal.up.light_amc.read",

    label: "UP field AMC — view",

    module: "up_light_amc",

    description: "View UP field AMC in this app.",

  },

  {

    key: "portal.up.light_amc.add",

    label: "UP field AMC — add",

    module: "up_light_amc",

    description: "Submit UP field AMC in this app.",

  },

  {

    key: "portal.up.kusumc_amc.read",

    label: "UP KUSUM-C AMC — view",

    module: "up_kusumc_amc",

    description: "View UP KUSUM-C field AMC in this app.",

  },

  {

    key: "portal.up.kusumc_amc.add",

    label: "UP KUSUM-C AMC — add",

    module: "up_kusumc_amc",

    description: "Submit UP KUSUM-C field AMC in this app.",

  },

  {

    key: "portal.up.powerpack_amc.read",

    label: "UP power pack AMC — view",

    module: "up_powerpack_amc",

    description: "View UP power pack field AMC in this app.",

  },

  {

    key: "portal.up.powerpack_amc.add",

    label: "UP power pack AMC — add",

    module: "up_powerpack_amc",

    description: "Submit UP power pack field AMC in this app.",

  },

  {

    key: "portal.up.offgrid_amc.read",

    label: "UP off grid AMC — view",

    module: "up_offgrid_amc",

    description: "View UP off grid field AMC in this app.",

  },

  {

    key: "portal.up.offgrid_amc.add",

    label: "UP off grid AMC — add",

    module: "up_offgrid_amc",

    description: "Submit UP off grid field AMC in this app.",

  },

  {

    key: "portal.up.ongrid_amc.read",

    label: "UP on grid AMC — view",

    module: "up_ongrid_amc",

    description: "View UP on grid field AMC in this app.",

  },

  {

    key: "portal.up.ongrid_amc.add",

    label: "UP on grid AMC — add",

    module: "up_ongrid_amc",

    description: "Submit UP on grid field AMC in this app.",

  },

  {

    key: "portal.bihar.ula.dashboard",

    label: "Bihar ULA — dashboard",

    module: "bihar_ula",

    description: "Open the Bihar ULA dashboard and reports.",

  },

  {

    key: "portal.bihar.ula.add",

    label: "Bihar ULA — add",

    module: "bihar_ula",

    description: "Submit Bihar ULA surveys in this app.",

  },

  {

    key: "portal.bihar.ula.read",

    label: "Bihar ULA — view",

    module: "bihar_ula",

    description: "View Bihar ULA surveys in this app.",

  },

  {

    key: "portal.vle.add",

    label: "Add VLE",

    module: "vle",

    description: "Add up to 5 VLEs on this DLE's team. Each VLE is saved as a user.",

  },

  {

    key: "portal.jammu.srt.read",

    label: "J&K SRT Survey — view",

    module: "jammu_srt",

    description: "View J&K SRT surveys for Jammu and Kashmir.",

  },

  {

    key: "portal.jammu.srt.add",

    label: "J&K SRT Survey — add",

    module: "jammu_srt",

    description: "Do a J&K SRT survey for a site in Jammu or Kashmir.",

  },

  {

    key: "portal.jammu.pre.read",

    label: "J&K SRT Pre Survey — view",

    module: "jammu_pre",

    description: "View J&K SRT pre surveys for Jammu and Kashmir, photos, and the dashboard.",

  },

  {

    key: "portal.jammu.pre.add",

    label: "J&K SRT Pre Survey — add",

    module: "jammu_pre",

    description: "Submit a J&K SRT pre survey for a building in Jammu or Kashmir.",

  },

];



/** Default scopes for new external portal API credentials. */

export const PORTAL_API_DEFAULT_SCOPES = ["all"];



export const PORTAL_SUPER_PERMISSION = "portal.rbac.manage";



export const PORTAL_API_CREDENTIALS_PERMISSION = "portal.api.credentials.manage";

/** Cannot be granted via portal roles, bootstrap, or user assignment in the app. */
export const PORTAL_SOFTWARE_RESTRICTED_PERMISSIONS = [
  PORTAL_SUPER_PERMISSION,
  PORTAL_API_CREDENTIALS_PERMISSION,
];

export const isPortalSoftwareRestrictedPermission = (key) =>
  PORTAL_SOFTWARE_RESTRICTED_PERMISSIONS.includes(String(key));

export const filterAssignablePortalPermissionKeys = (keys) =>
  (keys || []).filter((k) => !isPortalSoftwareRestrictedPermission(k));

export const isPortalViewPermissionKey = (key) =>
  /\.(read|dashboard)$/.test(String(key || ""));

const portalModuleKeys = () => {
  const byModule = new Map();
  for (const item of PORTAL_PERMISSION_CATALOG) {
    if (isPortalSoftwareRestrictedPermission(item.key)) continue;
    if (!byModule.has(item.module)) byModule.set(item.module, []);
    byModule.get(item.module).push(item.key);
  }
  return byModule;
};

/**
 * Role checkboxes assign a module. User type decides the work inside it.
 * Manager gets every action in that module. Viewer gets the view and report keys.
 */
export const expandPortalKeysForUserType = (assignedKeys, userType) => {
  const assigned = new Set(
    (assignedKeys || []).filter((key) => !isPortalSoftwareRestrictedPermission(key))
  );
  const type = normalizePortalRoleKind(userType);
  if (type === "dle") return [...assigned];

  const out = new Set();
  for (const moduleKeys of portalModuleKeys().values()) {
    if (!moduleKeys.some((key) => assigned.has(key))) continue;
    for (const key of moduleKeys) {
      if (type === "viewer" && !isPortalViewPermissionKey(key)) continue;
      out.add(key);
    }
  }
  return [...out];
};

export const normalizePortalRoleKind = (value) => {
  const kind = String(value || "").trim().toLowerCase();
  if (kind === "manager" || kind === "viewer") return kind;
  return "dle";
};

export const roleHasSoftwareRestrictedPermissions = (permissionKeys) =>
  (permissionKeys || []).some(isPortalSoftwareRestrictedPermission);

export const assertPortalPermissionKeysAssignableViaSoftware = (keys) => {
  const blocked = (keys || []).filter(isPortalSoftwareRestrictedPermission);
  if (blocked.length) {
    const error = new Error(
      `Portal admin permissions (${blocked.join(", ")}) cannot be granted through the app. DLE admin uses users.role=1 in the database only.`
    );
    error.statusCode = 422;
    throw error;
  }
};



const SSL_AMC_READ_DASHBOARD_PAIRS = [
  ["portal.bihar.ssl_amc.read", "portal.bihar.ssl_amc.dashboard"],
  ["portal.up.ssl_amc.read", "portal.up.ssl_amc.dashboard"],
];

/** Grant module dashboard keys when SSL AMC view is selected; remove dashboard when view is off. */
export const syncSslAmcDashboardPermissionKeys = (keys) => {
  const set = new Set(keys || []);
  for (const [readKey, dashKey] of SSL_AMC_READ_DASHBOARD_PAIRS) {
    if (set.has(readKey)) set.add(dashKey);
    else set.delete(dashKey);
  }
  return [...set];
};

/** Region module read permission (JWT users on hybrid routes — rarely used on public router). */

export const sslAmcReadPermission = (region) =>

  region === "up" ? "portal.up.ssl_amc.read" : "portal.bihar.ssl_amc.read";

export const sslAmcDashboardPermission = (region) =>
  region === "up"
    ? "portal.up.ssl_amc.dashboard"
    : "portal.bihar.ssl_amc.dashboard";



export const lightAmcReadPermission = (region) => {
  if (region === "ongrid") return "portal.up.ongrid_amc.read";
  if (region === "offgrid") return "portal.up.offgrid_amc.read";
  if (region === "powerpack") return "portal.up.powerpack_amc.read";
  if (region === "kusumc") return "portal.up.kusumc_amc.read";
  return region === "up" ? "portal.up.light_amc.read" : "portal.bihar.light_amc.read";
};

export const lightAmcAddPermission = (region) => {
  if (region === "ongrid") return "portal.up.ongrid_amc.add";
  if (region === "offgrid") return "portal.up.offgrid_amc.add";
  if (region === "powerpack") return "portal.up.powerpack_amc.add";
  if (region === "kusumc") return "portal.up.kusumc_amc.add";
  return region === "up" ? "portal.up.light_amc.add" : "portal.bihar.light_amc.add";
};


