/**
 * Single route map for the whole app.
 *
 * Bihar AMC and UP AMC are separate — always pass `bihar` or `up` explicitly.
 *
 * pages  → browser URLs       /bihar/amc/*  |  /up/amc/*
 * api    → this Node app      /api/bihar/amc/*  |  /api/up/amc/*
 * erp    → External klkerp.com /dle/bihar/ssl-amc/*  |  /dle/up/ssl-amc/*
 */

const erpSsl = (state) => `/dle/${state}/ssl-amc`
const erpUlaInstallation = (state) => `/dle/${state}/ula-installation`
const apiSsl = (state) => `/api/${state}/amc`

/** Browser page URLs */
export const pages = {
  login: '/login',
  register: '/register',
  dashboard: '/dashboard',
  profile: '/profile',
  attendance: '/attendance',
  dailyWork: '/daily-work',
  idCard: '/id-card',
  certificate: '/certificate',
  portalAccess: '/portal/access',
  userMaster: '/admin/users',
  myTeam: '/my-team',

  bihar: {
    amcDashboard: '/bihar/amc',
    amcUpload: '/bihar/amc/upload',
    amcList: '/bihar/amc/list',
    amcDetails: '/bihar/amc/details',
    complaint: '/bihar/amc/complaint',
    complaints: '/bihar/amc/complaints',
    lightAmc: '/bihar/amc/light',
    lightAmcList: '/bihar/amc/light/list',
    lightAmcDetails: '/bihar/amc/light/details',
    assignAmc: '/bihar/amc/assign',
    ulaForm: '/bihar/ula/form',
    ulaList: '/bihar/ula/list',
    ulaDashboard: '/bihar/ula/dashboard',
    ulaDetails: '/bihar/ula/details',
    ulaInspection: '/bihar/ula/inspection',
    ulaInspectionDashboard: '/bihar/ula/inspection/dashboard',
    ulaInspectionList: '/bihar/ula/inspection/list',
    ulaInspectionDetails: '/bihar/ula/inspection/details',
  },

  up: {
    amcDashboard: '/up/amc',
    amcUpload: '/up/amc/upload',
    amcList: '/up/amc/list',
    amcDetails: '/up/amc/details',
    lightAmc: '/up/amc/light',
    lightAmcList: '/up/amc/light/list',
    lightAmcDetails: '/up/amc/light/details',
    kusumcDashboard: '/up/kusumc/dashboard',
    kusumcAmc: '/up/kusumc/amc',
    kusumcAmcList: '/up/kusumc/amc/list',
    kusumcAmcDetails: '/up/kusumc/amc/details',
    powerpackDashboard: '/up/powerpack/dashboard',
    powerpackAmc: '/up/powerpack/amc',
    powerpackAmcList: '/up/powerpack/amc/list',
    powerpackAmcDetails: '/up/powerpack/amc/details',
    offgridDashboard: '/up/offgrid/dashboard',
    offgridAmc: '/up/offgrid/amc',
    offgridAmcList: '/up/offgrid/amc/list',
    offgridAmcDetails: '/up/offgrid/amc/details',
    ongridDashboard: '/up/ongrid/dashboard',
    ongridAmc: '/up/ongrid/amc',
    ongridAmcList: '/up/ongrid/amc/list',
    ongridAmcDetails: '/up/ongrid/amc/details',
  },

  jammu: {
    srtDashboard: '/jk/srt/dashboard',
    srtForm: '/jk/srt/form',
    srtAssign: '/jk/srt/assign',
    srtAssigned: '/jk/srt/assigned',
    srtList: '/jk/srt/list',
    srtDetails: '/jk/srt/details',
    preDashboard: '/jk/pre/dashboard',
    preForm: '/jk/pre/form',
    preList: '/jk/pre/list',
    preDetails: '/jk/pre/details',
  },
}

/** Old page URLs → redirect targets (router.jsx) */
export const legacyPages = {
  '/authentication/login/': pages.login,
  '/authentication/login': pages.login,
  '/DLE/dashboard': pages.dashboard,
  '/dle/register-form': pages.register,
  '/dle/user-profile': pages.profile,
  '/dle/id-card': pages.idCard,
  '/dle/user-cerficate': pages.certificate,
  '/bihar/ssl/dashboard': pages.bihar.amcDashboard,
  '/bihar/ssl-amc/upload-form': pages.bihar.amcUpload,
  '/bihar/ssl-amc/view-document': pages.bihar.amcList,
  '/bihar/ssl-amc/view-document-details': pages.bihar.amcDetails,
  '/bihar/ssl-amc/complaint': pages.bihar.complaint,
  '/bihar/ssl-amc/view-complaint': pages.bihar.complaints,
  '/bihar/ssl-amc/view-complaint-details': pages.bihar.complaints,
  '/bihar/ssl-amc/light-amc': pages.bihar.lightAmc,
  '/bihar/ssl-amc/view-light-amc': pages.bihar.lightAmcList,
  '/bihar/ssl-amc/view-light-amc-details': pages.bihar.lightAmcDetails,
  '/uttarpradesh/ssl-amc/Dashboard': pages.up.amcDashboard,
  '/uttarpradesh/ssl-amc/upload-form': pages.up.amcUpload,
  '/uttarpradesh/ssl-amc/view-document': pages.up.amcList,
  '/uttarpradesh/ssl-amc/view-document-details': pages.up.amcDetails,
  '/uttarpradesh/ssl-amc/light-amc': pages.up.lightAmc,
  '/uttarpradesh/ssl-amc/view-light-amc': pages.up.lightAmcList,
  '/uttarpradesh/ssl-amc/view-light-amc-details': pages.up.lightAmcDetails,
}

/** External ERP — master data & complaints (klkerp.com) */
export const erp = {
  ssl: {
    volume: (state) => `${erpSsl(state)}/volume`,
    district: (state) => `${erpSsl(state)}/district`,
    blocks: (state) => `${erpSsl(state)}/blocks`,
    panchayat: (state) => `${erpSsl(state)}/panchayat`,
    details: (state) => `${erpSsl(state)}/details`,
    assign: (state) => `${erpSsl(state)}/assign`,
    complaintDetails: (state) => `${erpSsl(state)}/complaint/details`,
    complaintStore: (state) => `${erpSsl(state)}/complaint/store`,
    complaintView: (state) => `${erpSsl(state)}/complaint/view`,
  },
  /** Bihar ULA site survey — location master from klkerp */
  ulaInstallation: {
    district: (state = 'bihar') => `${erpUlaInstallation(state)}/district`,
    blocks: (state = 'bihar') => `${erpUlaInstallation(state)}/blocks`,
    panchayat: (state = 'bihar') => `${erpUlaInstallation(state)}/panchayat`,
  },
}

/** This Node app — all paths start with /api */
export const api = {
  auth: {
    login: '/api/auth/login',
    register: '/api/auth/register',
    logout: '/api/auth/logout',
    refresh: '/api/auth/refresh',
    profile: '/api/auth/profile',
    changePassword: '/api/auth/change-password',
    profileImage: '/api/auth/profile-image',
  },
  ssl: {
    get: (state) => `${apiSsl(state)}/get`,
    store: (state) => `${apiSsl(state)}/store`,
    create: (state) => `${apiSsl(state)}/store`,
    view: (state) => `${apiSsl(state)}/view`,
    update: (state) => `${apiSsl(state)}/update`,
    approvalStatus: (state) => `${apiSsl(state)}/approval/status`,
    approvalList: (state) => `${apiSsl(state)}/approval/list`,
    approvalPending: (state) => `${apiSsl(state)}/approval/pending`,
    dashboard: (state) => `${apiSsl(state)}/dashboard/district`,
    dashboardDistrict: (state) => `${apiSsl(state)}/dashboard/district`,
    downloadDocuments: (state) => `${apiSsl(state)}/download-documents`,
  },
  lightAmc: {
    get: '/api/light-amc/get',
    list: '/api/light-amc/get',
    store: '/api/light-amc/store',
    last: '/api/light-amc/last',
    periodStatus: '/api/light-amc/period-status',
    recentDone: '/api/light-amc/recent-done',
    view: (id) => `/api/light-amc/view/${id}`,
    downloadImages: (id) => `/api/light-amc/download-images/${id}`,
    update: (id) => `/api/light-amc/update/${id}`,
    import: '/api/light-amc/import',
    importTemplate: '/api/light-amc/import-template',
    /** External portal — no JWT; requires company_id query */
    portalList: (state) => `${apiSsl(state)}/light/list`,
    portalGet: (state) => `${apiSsl(state)}/light/get`,
    portalView: (state, id) => `${apiSsl(state)}/light/view/${id}`,
    portalApprovalList: (state) => `${apiSsl(state)}/light/approval/list`,
    portalApprovalPending: (state) => `${apiSsl(state)}/light/approval/pending`,
    portalApprovalStatus: (state) => `${apiSsl(state)}/light/approval/status`,
  },
  attendance: {
    today: '/api/attendance/today',
    month: '/api/attendance/month',
    punchIn: '/api/attendance/punch-in',
    punchOut: '/api/attendance/punch-out',
    workReport: '/api/attendance/work-report',
  },
  userMaster: {
    users: '/api/user-master/users',
    user: (id) => `/api/user-master/users/${id}`,
  },
  team: {
    vles: '/api/team/vles',
    vle: (id) => `/api/team/vles/${id}`,
  },
  portal: {
    permissions: '/api/portal/access/permissions',
    roles: '/api/portal/access/roles',
    role: (id) => `/api/portal/access/roles/${id}`,
    roleMembers: (id) => `/api/portal/access/roles/${id}/users`,
    users: '/api/portal/access/users',
    userRoles: (userId) => `/api/portal/access/users/${userId}/roles`,
    me: '/api/portal/access/me',
    bootstrap: '/api/portal/access/bootstrap',
    apiCredentials: '/api/portal/access/api-credentials',
    apiCredential: (id) => `/api/portal/access/api-credentials/${id}`,
    apiCredentialRotateSecret: (id) =>
      `/api/portal/access/api-credentials/${id}/rotate-secret`,
    integrationCatalog: '/api/portal/access/integration-catalog',
  },
  portalIntegration: {
    me: '/api/portal/integration/me',
  },
  biharUla: {
    list: '/api/bihar/ula/list',
    report: '/api/bihar/ula/report',
    checkUnique: '/api/bihar/ula/check-unique',
    store: '/api/bihar/ula/store',
    view: (id) => `/api/bihar/ula/${id}`,
    downloadImagesZip: (id) => `/api/bihar/ula/${id}/download-images`,
    inspectionImagesZip: (id) => `/api/bihar/ula/inspection/${id}/download-images`,
    secondVisit: (id) => `/api/bihar/ula/${id}/second-visit`,
    approval: (id) => `/api/bihar/ula/${id}/approval`,
    consentForm: (id) => `/api/bihar/ula/${id}/consent-form`,
    inspectionList: '/api/bihar/ula/inspection/list',
    inspectionSite: '/api/bihar/ula/inspection/site',
    inspectionStore: '/api/bihar/ula/inspection/store',
    inspectionView: (id) => `/api/bihar/ula/inspection/${id}`,
    inspectionApproval: (id) => `/api/bihar/ula/inspection/${id}/approval`,
    payments: '/api/bihar/ula/payments',
    payment: (id) => `/api/bihar/ula/payments/${id}`,
    paymentExpenses: (id) => `/api/bihar/ula/payments/${id}/expenses`,
    paymentExpense: (id) => `/api/bihar/ula/payments/expenses/${id}`,
  },
  jammuSrt: {
    sites: '/api/jk/srt/sites',
    assignees: '/api/jk/srt/assignees',
    assignments: '/api/jk/srt/assignments',
    list: '/api/jk/srt/list',
    report: '/api/jk/srt/report',
    store: '/api/jk/srt/store',
    view: (id) => `/api/jk/srt/${id}`,
    images: (id) => `/api/jk/srt/${id}/images`,
    approval: (id) => `/api/jk/srt/${id}/approval`,
  },
  jammuPre: {
    list: '/api/jk/pre/list',
    report: '/api/jk/pre/report',
    store: '/api/jk/pre/store',
    signature: '/api/jk/pre/signature',
    signatureFile: '/api/jk/pre/signature/file',
    view: (id) => `/api/jk/pre/${id}`,
    images: (id) => `/api/jk/pre/${id}/images`,
    approval: (id) => `/api/jk/pre/${id}/approval`,
  },
}

// Backward-compatible aliases used across the app
export const external = erp
export const app = api
