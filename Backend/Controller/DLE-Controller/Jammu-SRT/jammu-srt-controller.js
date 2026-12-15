import prisma from "../../../Config/Prisma.js";
import { resolveStoredFileUrl } from "../../../Utils/publicUrl.js";
import { resolveJwtUserId } from "../../../Utils/requestUser.js";
import { readStoredFileBuffer } from "../../../Utils/objectStorage.js";
import {
  AMC_DOC_APPROVAL,
  buildAmcApprovalUpdateData,
  serializeAmcApprovalFields,
} from "../../../Utils/amcApproval.js";
import { normalizePortalRoleKind } from "../../../Utils/portalPermissionCatalog.js";
import {
  isExternalPortalRequest,
  isUserMasterAdmin,
  requestCanManageAllWork,
  requestSeesAllPortalData,
  USER_ROLE_DLE,
  USER_ROLE_VLE,
} from "../../../Utils/userRoles.js";

export const JAMMU_SRT_COMPANY_ID = String(
  process.env.JAMMU_SRT_COMPANY_ID || "KLK19022025"
).trim();

const SITES_URL = String(
  process.env.JAMMU_SRT_SITES_URL ||
    "https://klkerp.com/api/dle/ext/jammu/srt-70mw/view"
).trim();

export const CHECKLIST_ITEMS = [
  { key: "foundation", label: "Foundation" },
  { key: "structure_hdg", label: "Structure (HDG) – if used" },
  { key: "aluminium_structure", label: "Aluminium Structure (Tin Shed) – if used" },
  { key: "acdb", label: "ACDB (AC Distribution Box)" },
  { key: "dcdb", label: "DCDB (DC Distribution Box)" },
  { key: "inverter", label: "Inverter" },
  { key: "earthing", label: "Earthing" },
  { key: "dc_wire", label: "DC Wire" },
  { key: "ac_wire", label: "AC Wire" },
  { key: "body_earthing", label: "Body Earthing" },
  { key: "insulators", label: "Insulators" },
  { key: "fire_safety", label: "Fire Extinguisher & Fire Bucket (above 10 kW)" },
  { key: "modules", label: "Modules (Solar PV Panels)" },
];

const METER_TYPES = new Set(["smart", "old", "none"]);
const METER_REASONS = new Set(["direct_unmetered", "no_connection"]);
const BILL_REASONS = new Set(["bill_not_at_office", "caretaker_unavailable", "no_connection"]);

const PHOTO_COLUMNS = {
  panel_stand: "panel_stand",
  panel_stand_extra: "panel_stand_extra",
  inverter_boxes: "inverter_boxes",
  inverter_boxes_extra: "inverter_boxes_extra",
  earthing: "earthing",
  fire_safety: "fire_safety",
  meter: "meter_photo",
  bill: "bill_photo",
  selfie: "selfie",
};

const clip = (value, max) => String(value ?? "").trim().slice(0, max);

const isJammuOrKashmirUserState = (value) => {
  const key = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return key === "jammu" || key === "kashmir" || key === "jammu and kashmir";
};

const flag = (value) =>
  value === true || value === 1 || value === "1" || value === "true" || value === "yes" ? 1 : 0;

const capacityKw = (value) => {
  const match = String(value || "").replace(/,/g, "").match(/[\d.]+/);
  const number = match ? Number(match[0]) : NaN;
  return Number.isFinite(number) ? number : null;
};

const textFrom = (row, keys) => {
  for (const key of keys) {
    const value = row?.[key];
    if (value == null) continue;
    const text = String(value).trim();
    if (text && text !== "null" && text !== "undefined") return text.slice(0, 255);
  }
  return "";
};

const isSiteRow = (row) =>
  Boolean(
    row &&
      typeof row === "object" &&
      !Array.isArray(row) &&
      (row.site_name || row.site_code || row.siteName || row.siteCode)
  );

const siteRowsFrom = (value) => {
  if (Array.isArray(value)) return value.filter(isSiteRow);
  if (!isSiteRow(value) && value && typeof value === "object") {
    const nested = Object.values(value).filter(isSiteRow);
    if (nested.length) return nested;
  }
  if (isSiteRow(value)) return [value];
  return [];
};

const extractRows = (payload) => {
  if (Array.isArray(payload)) return payload.filter(isSiteRow);
  if (!payload || typeof payload !== "object") return [];
  const buckets = ["srt", "data", "sites", "records", "rows", "result", "list"];
  let best = [];
  for (const key of buckets) {
    const rows = siteRowsFrom(payload[key]);
    if (rows.length > best.length) best = rows;
    const value = payload[key];
    if (value && typeof value === "object" && !Array.isArray(value)) {
      for (const inner of buckets) {
        const nested = siteRowsFrom(value[inner]);
        if (nested.length > best.length) best = nested;
      }
    }
  }
  if (best.length) return best;
  return siteRowsFrom(payload);
};

export const normalizeSrtSite = (row, index = 0) => {
  if (!row || typeof row !== "object" || Array.isArray(row)) return null;
  const siteCode = textFrom(row, ["site_code", "siteCode", "code", "uid", "site_id", "sr_no"]);
  const siteName = textFrom(row, [
    "site_name",
    "siteName",
    "name",
    "beneficiary_name",
    "consumer_name",
    "building_name",
    "office_name",
    "location_name",
  ]);
  const id =
    textFrom(row, ["id", "site_id", "site_code", "code", "uid"]) ||
    siteCode ||
    siteName ||
    String(index + 1);
  if (!siteCode && !siteName && !textFrom(row, ["district", "address"])) return null;
  return {
    id,
    site_code: siteCode || id,
    site_name: siteName || siteCode || "Installed site",
    state: textFrom(row, ["state", "state_name"]).toLowerCase(),
    district: textFrom(row, ["district", "district_name"]),
    block: textFrom(row, ["block", "block_name", "tehsil"]),
    village: textFrom(row, ["village", "village_name", "panchayat"]),
    address: textFrom(row, ["address", "site_address", "location", "full_address"]).slice(0, 500),
    capacity: textFrom(row, [
      "plant_sc",
      "capacity",
      "capacity_kw",
      "plant_capacity",
      "kw",
      "sanction_load",
      "sanctioned_load",
    ]),
    vendor_name: textFrom(row, ["vendor_name", "installer", "vendorName"]),
    installation_date: textFrom(row, [
      "installation_date",
      "inst_date",
      "date_of_installation",
      "install_date",
      "completion_date",
      "installed_on",
    ]),
    department: textFrom(row, ["dept_name", "department", "dept"]),
    ca_no: textFrom(row, ["ca_no", "consumer_no", "ca"]),
  };
};

const storedPhoto = (req, field) => req.files?.[field]?.[0]?.storedPath || "";

const withPhotoUrls = (req, row) => {
  const photos = {};
  for (const [field, column] of Object.entries(PHOTO_COLUMNS)) {
    const stored = row[column] || "";
    photos[field] = stored
      ? { path: stored, url: resolveStoredFileUrl(req, stored) }
      : null;
  }
  let checklist = {};
  let site = null;
  try {
    checklist = JSON.parse(row.checklist || "{}");
  } catch {
    checklist = {};
  }
  try {
    site = row.site_snapshot ? JSON.parse(row.site_snapshot) : null;
  } catch {
    site = null;
  }
  return {
    id: row.id?.toString?.() ?? String(row.id),
    company_id: row.company_id,
    user_id: row.user_id,
    surveyed_by: row.surveyed_by,
    survey_kind: row.survey_kind,
    external_site_id: row.external_site_id,
    site_code: row.site_code,
    site_name: row.site_name,
    district: row.district,
    block: row.block,
    village: row.village,
    address: row.address,
    capacity: row.capacity,
    vendor_name: row.vendor_name,
    installation_date: row.installation_date,
    caretaker_name: row.caretaker_name,
    caretaker_phone: row.caretaker_phone,
    consumer_number: row.consumer_number,
    consumer_unavailable: row.consumer_unavailable,
    meter_type: row.meter_type,
    meter_absent_reason: row.meter_absent_reason,
    sanctioned_load: row.sanctioned_load,
    load_unavailable: row.load_unavailable,
    bill_available: row.bill_available,
    bill_absent_reason: row.bill_absent_reason,
    checklist,
    site,
    photos,
    photo_count: Object.values(photos).filter((photo) => photo?.path).length,
    department: site?.department || "",
    state: site?.state || "",
    latitude: row.latitude,
    longitude: row.longitude,
    ...serializeAmcApprovalFields(row),
    created_at: row.created_at,
  };
};

const visibleUserIds = async (req) => {
  if (isExternalPortalRequest(req) || requestSeesAllPortalData(req)) return null;
  const me = resolveJwtUserId(req);
  if (!me || !/^\d+$/.test(String(me))) return [];
  const ids = new Set([String(me)]);
  const children = await prisma.user.findMany({
    where: { parent_user_id: BigInt(me) },
    select: { id: true },
  });
  children.forEach((child) => ids.add(String(child.id)));
  return [...ids];
};

const surveyListWhere = async (req) => {
  if (isExternalPortalRequest(req)) {
    return { company_id: String(req.portalCompanyId || "") };
  }
  const userIds = await visibleUserIds(req);
  return userIds ? { user_id: { in: userIds } } : {};
};

const surveyVisible = async (req, row) => {
  if (isExternalPortalRequest(req)) {
    return String(row?.company_id || "") === String(req.portalCompanyId || "");
  }
  const userIds = await visibleUserIds(req);
  return !userIds || userIds.includes(String(row.user_id || ""));
};

const loadActor = async (req) => {
  const id = resolveJwtUserId(req);
  if (!id || !/^\d+$/.test(String(id))) return null;
  return prisma.user.findUnique({
    where: { id: BigInt(id) },
    select: {
      id: true,
      role: true,
      parent_user_id: true,
      company_id: true,
      name: true,
      user_type: true,
    },
  });
};

/** Admin and a manager see every site. A DLE or viewer only sees sites assigned to them. */
const surveyScope = async (req) => {
  if (isExternalPortalRequest(req)) {
    return { managesAll: true, ownerId: "" };
  }
  if (isUserMasterAdmin(req.user)) {
    return { managesAll: true, ownerId: String(resolveJwtUserId(req) || "") };
  }
  const actor = await loadActor(req);
  if (!actor) return { managesAll: false, ownerId: "" };
  if (Number(actor.role) === USER_ROLE_VLE && actor.parent_user_id) {
    const parent = await prisma.user.findUnique({
      where: { id: actor.parent_user_id },
      select: { id: true, role: true, user_type: true },
    });
    if (parent && Number(parent.role) === USER_ROLE_DLE) {
      return {
        managesAll: normalizePortalRoleKind(parent.user_type) === "manager",
        ownerId: parent.id.toString(),
      };
    }
  }
  return {
    managesAll: normalizePortalRoleKind(actor.user_type) === "manager",
    ownerId: actor.id.toString(),
  };
};

const portalCompanyId = async (req) => {
  if (isExternalPortalRequest(req)) {
    return String(req.portalCompanyId || "").trim() || JAMMU_SRT_COMPANY_ID;
  }
  const actor = await loadActor(req);
  let company = String(actor?.company_id || "").trim();
  if (Number(actor?.role) === USER_ROLE_VLE && actor?.parent_user_id) {
    const parent = await prisma.user.findUnique({
      where: { id: actor.parent_user_id },
      select: { company_id: true },
    });
    company = String(parent?.company_id || company).trim();
  }
  return company || JAMMU_SRT_COMPANY_ID;
};

const fetchInstalledSites = async () => {
  const url = new URL(SITES_URL);
  url.searchParams.set("company_id", JAMMU_SRT_COMPANY_ID);
  const headers = { Accept: "application/json" };
  const token = String(process.env.JAMMU_SRT_API_TOKEN || "").trim();
  if (token) headers["x-api-token"] = token;

  const upstream = await fetch(url, { method: "GET", headers });
  const rawText = await upstream.text();
  let payload = null;
  try {
    payload = rawText ? JSON.parse(rawText) : null;
  } catch {
    payload = null;
  }

  if (!upstream.ok) {
    const message =
      payload?.message || "Installed site list could not be loaded from KLK ERP.";
    const error = new Error(`${message} Company ${JAMMU_SRT_COMPANY_ID} was sent to the site API.`);
    error.statusCode = 502;
    throw error;
  }

  return extractRows(payload)
    .map((row, index) => normalizeSrtSite(row, index))
    .filter(Boolean);
};

const assignmentRows = async (where) => {
  const rows = await prisma.jammuSrtSiteAssignment.findMany({
    where,
    orderBy: [{ site_name: "asc" }, { id: "desc" }],
  });
  const userIds = [
    ...new Set(rows.map((row) => row.user_id).filter((id) => /^\d+$/.test(String(id)))),
  ].map((id) => BigInt(id));
  const users = userIds.length
    ? await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true },
      })
    : [];
  const names = new Map(users.map((user) => [user.id.toString(), user.name]));
  return rows.map((row) => ({
    external_site_id: row.external_site_id,
    user_id: row.user_id,
    user_name: names.get(String(row.user_id)) || "DLE",
    site_code: row.site_code,
    site_name: row.site_name,
    district: row.district,
    state: row.state,
  }));
};

export const listJammuSrtSites = async (req, res) => {
  try {
    if (isExternalPortalRequest(req)) {
      const companyId = String(req.portalCompanyId || "").trim();
      if (companyId && companyId !== JAMMU_SRT_COMPANY_ID) {
        return res.json({
          success: true,
          company_id: companyId,
          assigned_only: false,
          assignments: [],
          data: [],
        });
      }
    }
    const sites = await fetchInstalledSites();
    const companyId = await portalCompanyId(req);
    const scope = await surveyScope(req);

    if (scope.managesAll) {
      const assignments = await assignmentRows({ company_id: companyId });
      return res.json({
        success: true,
        company_id: companyId,
        assigned_only: false,
        assignments,
        data: sites,
      });
    }

    const mine = await prisma.jammuSrtSiteAssignment.findMany({
      where: { user_id: scope.ownerId },
      select: { external_site_id: true },
    });
    const allowed = new Set(mine.map((row) => String(row.external_site_id)));
    return res.json({
      success: true,
      company_id: companyId,
      assigned_only: true,
      data: sites.filter((site) => allowed.has(String(site.id))),
    });
  } catch (error) {
    console.error("JAMMU SRT SITES ERROR:", error);
    return res.status(error.statusCode || 502).json({
      success: false,
      message: error.message || "Installed site list could not be loaded from KLK ERP.",
    });
  }
};

export const listJammuSrtAssignmentTable = async (req, res) => {
  try {
    const scope = await surveyScope(req);
    const companyId = await portalCompanyId(req);
    const where = scope.managesAll
      ? { company_id: companyId }
      : { user_id: scope.ownerId };
    return res.json({
      success: true,
      assigned_only: !scope.managesAll,
      data: await assignmentRows(where),
    });
  } catch (error) {
    console.error("JAMMU SRT ASSIGNMENT TABLE ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Could not load assigned sites.",
    });
  }
};

export const listJammuSrtAssignees = async (req, res) => {
  try {
    const companyId = await portalCompanyId(req);
    const users = await prisma.user.findMany({
      where: {
        company_id: companyId,
        role: USER_ROLE_DLE,
        user_type: "dle",
        approval_status: 1,
      },
      select: { id: true, name: true, email: true, contact_no: true, state: true },
      orderBy: { name: "asc" },
    });
    const regionUsers = users.filter((user) => isJammuOrKashmirUserState(user.state));
    return res.json({
      success: true,
      data: regionUsers.map((user) => ({
        id: user.id.toString(),
        name: user.name,
        email: user.email,
        contact_no: user.contact_no,
        state: user.state,
      })),
    });
  } catch (error) {
    console.error("JAMMU SRT ASSIGNEES ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Could not load DLEs.",
    });
  }
};

export const saveJammuSrtAssignments = async (req, res) => {
  try {
    const companyId = await portalCompanyId(req);
    const actorId = resolveJwtUserId(req);
    const userId = clip(req.body?.user_id, 50);
    const sites = Array.isArray(req.body?.sites) ? req.body.sites : [];
    const siteRows = sites
      .map((site) => ({
        id: clip(site?.id, 100),
        site_code: clip(site?.site_code, 100) || null,
        site_name: clip(site?.site_name, 255) || null,
        district: clip(site?.district, 255) || null,
        state: clip(site?.state, 50) || null,
      }))
      .filter((site) => site.id);

    if (!siteRows.length) {
      return res.status(422).json({
        success: false,
        message: "Select at least one site.",
      });
    }

    if (userId) {
      if (!/^\d+$/.test(userId)) {
        return res.status(422).json({ success: false, message: "Choose a DLE." });
      }
      const dle = await prisma.user.findFirst({
        where: {
          id: BigInt(userId),
          company_id: companyId,
          role: USER_ROLE_DLE,
          user_type: "dle",
          approval_status: 1,
        },
        select: { id: true, state: true },
      });
      if (!dle || !isJammuOrKashmirUserState(dle.state)) {
        return res.status(422).json({
          success: false,
          message: "Choose an approved DLE registered in Jammu or Kashmir.",
        });
      }
    }

    for (const site of siteRows) {
      if (!userId) {
        await prisma.jammuSrtSiteAssignment.deleteMany({
          where: { company_id: companyId, external_site_id: site.id },
        });
        continue;
      }
      await prisma.jammuSrtSiteAssignment.upsert({
        where: {
          company_id_external_site_id: {
            company_id: companyId,
            external_site_id: site.id,
          },
        },
        create: {
          company_id: companyId,
          external_site_id: site.id,
          site_code: site.site_code,
          site_name: site.site_name,
          district: site.district,
          state: site.state,
          user_id: userId,
          assigned_by: actorId
            ? String(actorId)
            : isExternalPortalRequest(req)
              ? `portal:${req.portalApiCredentialId || "external"}`
              : null,
        },
        update: {
          site_code: site.site_code,
          site_name: site.site_name,
          district: site.district,
          state: site.state,
          user_id: userId,
          assigned_by: actorId
            ? String(actorId)
            : isExternalPortalRequest(req)
              ? `portal:${req.portalApiCredentialId || "external"}`
              : null,
        },
      });
    }

    return res.json({
      success: true,
      message: userId ? "Sites assigned." : "Sites unassigned.",
      assignments: await assignmentRows({ company_id: companyId }),
    });
  } catch (error) {
    console.error("JAMMU SRT ASSIGN ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Could not save site assignments.",
    });
  }
};

export const listJammuSrtSurveys = async (req, res) => {
  try {
    const where = await surveyListWhere(req);
    const rows = await prisma.jammuSrtSurvey.findMany({
      where,
      orderBy: [{ id: "desc" }],
    });
    return res.json({
      success: true,
      data: rows.map((row) => withPhotoUrls(req, row)),
    });
  } catch (error) {
    console.error("JAMMU SRT LIST ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Could not load J&K SRT surveys.",
    });
  }
};

export const viewJammuSrtSurvey = async (req, res) => {
  try {
    const id = String(req.params.id || "").trim();
    if (!/^\d+$/.test(id)) {
      return res.status(404).json({ success: false, message: "Survey not found." });
    }
    const row = await prisma.jammuSrtSurvey.findUnique({ where: { id: BigInt(id) } });
    if (!row || !(await surveyVisible(req, row))) {
      return res.status(404).json({ success: false, message: "Survey not found." });
    }
    return res.json({ success: true, data: withPhotoUrls(req, row) });
  } catch (error) {
    console.error("JAMMU SRT VIEW ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Could not open this survey.",
    });
  }
};

export const storeJammuSrtSurvey = async (req, res) => {
  try {
    const userId = resolveJwtUserId(req);
    if (!userId) {
      return res.status(401).json({ success: false, message: "Login required." });
    }

    const kind = clip(req.body?.survey_kind, 10).toLowerCase();
    if (kind !== "pre" && kind !== "post") {
      return res.status(422).json({
        success: false,
        message: "Choose post survey or pre survey.",
      });
    }

    let site = null;
    if (req.body?.site) {
      try {
        site = typeof req.body.site === "string" ? JSON.parse(req.body.site) : req.body.site;
      } catch {
        site = null;
      }
    }
    const normalized = normalizeSrtSite(site || {}, 0);
    const fromList = Boolean(normalized?.id);

    const siteName = fromList ? clip(normalized.site_name, 255) : clip(req.body?.site_name, 255);
    if (!siteName) {
      return res.status(422).json({
        success: false,
        message: fromList ? "Select an installed site from the KLK site list." : "Site name is required.",
      });
    }

    const district = fromList ? normalized.district : clip(req.body?.district, 255);
    if (!fromList && !district) {
      return res.status(422).json({
        success: false,
        message: "District is required when the site is not in the installed list.",
      });
    }

    const siteCode = fromList ? clip(normalized.site_code, 100) : clip(req.body?.site_code, 100);

    const scope = await surveyScope(req);
    if (!scope.managesAll) {
      if (!fromList) {
        return res.status(422).json({
          success: false,
          message: "You can survey only the installed sites assigned to you.",
        });
      }
      const assigned = await prisma.jammuSrtSiteAssignment.findFirst({
        where: {
          external_site_id: clip(normalized.id, 100),
          user_id: scope.ownerId,
        },
        select: { id: true },
      });
      if (!assigned) {
        return res.status(422).json({
          success: false,
          message: "This site is not assigned to you.",
        });
      }
    }

    const recordCompany = isExternalPortalRequest(req)
      ? String(req.portalCompanyId || "").trim() || JAMMU_SRT_COMPANY_ID
      : JAMMU_SRT_COMPANY_ID;
    const openWhere = {
      company_id: recordCompany,
      approval_status: { not: AMC_DOC_APPROVAL.REJECTED },
    };
    if (fromList) {
      openWhere.external_site_id = clip(normalized.id, 100);
    } else {
      openWhere.external_site_id = null;
      openWhere.site_name = siteName;
      if (siteCode) openWhere.site_code = siteCode;
      else openWhere.district = district || null;
    }
    const openSurvey = await prisma.jammuSrtSurvey.findFirst({
      where: openWhere,
      select: { id: true, approval_status: true },
    });
    if (openSurvey) {
      const statusLabel =
        Number(openSurvey.approval_status) === AMC_DOC_APPROVAL.APPROVED ? "approved" : "pending";
      return res.status(422).json({
        success: false,
        message: `This site already has a ${statusLabel} survey. Survey it again only after that survey is rejected.`,
      });
    }

    const caretakerName = clip(req.body?.caretaker_name, 255);
    const caretakerPhone = clip(req.body?.caretaker_phone, 20).replace(/\D/g, "").slice(0, 10);
    if (!caretakerName || caretakerPhone.length !== 10) {
      return res.status(422).json({
        success: false,
        message: "Caretaker name and a 10-digit phone number are required.",
      });
    }

    const meterType = clip(req.body?.meter_type, 20).toLowerCase();
    if (!METER_TYPES.has(meterType)) {
      return res.status(422).json({
        success: false,
        message: "Select the meter type: Smart Meter, Old Meter, or No Meter.",
      });
    }
    const meterReason = clip(req.body?.meter_absent_reason, 255);
    if (meterType === "none" && !METER_REASONS.has(meterReason)) {
      return res.status(422).json({
        success: false,
        message: "Select why the meter is not present.",
      });
    }

    const billAvailable = flag(req.body?.bill_available);
    const billReason = clip(req.body?.bill_absent_reason, 255);
    if (!billAvailable && !BILL_REASONS.has(billReason)) {
      return res.status(422).json({
        success: false,
        message: "Select why the electricity bill is not available.",
      });
    }

    const consumerUnavailable = flag(req.body?.consumer_unavailable);
    const consumerNumber = clip(req.body?.consumer_number, 100);
    if (!consumerUnavailable && !consumerNumber) {
      return res.status(422).json({
        success: false,
        message: "Enter the consumer number, or mark it not available.",
      });
    }

    const loadUnavailable = flag(req.body?.load_unavailable);
    const sanctionedLoad = clip(req.body?.sanctioned_load, 50);
    if (!loadUnavailable && !sanctionedLoad) {
      return res.status(422).json({
        success: false,
        message: "Enter the sanctioned load, or mark it not available.",
      });
    }

    let checklistInput = {};
    try {
      checklistInput =
        typeof req.body?.checklist === "string"
          ? JSON.parse(req.body.checklist || "{}")
          : req.body?.checklist || {};
    } catch {
      checklistInput = {};
    }
    const checklist = {};
    for (const item of CHECKLIST_ITEMS) {
      const entry = checklistInput[item.key] || {};
      const status = clip(entry.status, 3).toLowerCase();
      if (status !== "yes" && status !== "no") {
        return res.status(422).json({
          success: false,
          message: `Mark Yes or No for ${item.label}.`,
        });
      }
      checklist[item.key] = {
        status,
        remarks: clip(entry.remarks, 500),
      };
    }

    const latitude = clip(req.body?.latitude, 50);
    const longitude = clip(req.body?.longitude, 50);
    if (!latitude || !longitude) {
      return res.status(422).json({
        success: false,
        message: "Turn on GPS. Latitude and longitude are required.",
      });
    }

    const photos = Object.fromEntries(
      Object.keys(PHOTO_COLUMNS).map((field) => [field, storedPhoto(req, field)])
    );
    const requiredPhotos = [
      ["panel_stand", "Solar panels, stand and base"],
      ["inverter_boxes", "Inverter, boxes and wires"],
      ["earthing", "Earthing and insulators"],
      ["selfie", "Site visit selfie"],
    ];
    if (meterType === "smart" || meterType === "old") {
      requiredPhotos.push(["meter", "Electricity meter"]);
    }
    if (billAvailable) requiredPhotos.push(["bill", "Latest electricity bill"]);
    const capacity = fromList ? normalized.capacity : clip(req.body?.capacity, 50);
    const kw = capacityKw(capacity);
    if ((kw != null && kw > 10) || checklist.fire_safety?.status === "yes") {
      requiredPhotos.push(["fire_safety", "Fire extinguisher and fire bucket"]);
    }
    for (const [field, label] of requiredPhotos) {
      if (!photos[field]) {
        return res.status(422).json({
          success: false,
          message: `Photo is required: ${label}.`,
        });
      }
    }

    const actor = await prisma.user.findUnique({
      where: { id: BigInt(userId) },
      select: { name: true },
    });

    const saved = await prisma.jammuSrtSurvey.create({
      data: {
        company_id: recordCompany,
        user_id: String(userId),
        surveyed_by: clip(actor?.name, 255) || null,
        survey_kind: "post",
        external_site_id: fromList ? clip(normalized.id, 100) : null,
        site_code: siteCode || null,
        site_name: siteName,
        district: district || null,
        block: fromList ? normalized.block || null : clip(req.body?.block, 255) || null,
        village: fromList ? normalized.village || null : clip(req.body?.village, 255) || null,
        address: fromList ? normalized.address || null : clip(req.body?.address, 2000) || null,
        capacity: capacity || null,
        vendor_name: fromList ? normalized.vendor_name || null : null,
        installation_date: fromList ? normalized.installation_date || null : null,
        caretaker_name: caretakerName,
        caretaker_phone: caretakerPhone,
        consumer_number: consumerUnavailable ? null : consumerNumber,
        consumer_unavailable: consumerUnavailable,
        meter_type: meterType,
        meter_absent_reason: meterType === "none" ? meterReason : null,
        sanctioned_load: loadUnavailable ? null : sanctionedLoad,
        load_unavailable: loadUnavailable,
        bill_available: billAvailable,
        bill_absent_reason: billAvailable ? null : billReason,
        checklist: JSON.stringify(checklist),
        site_snapshot: fromList
          ? JSON.stringify(normalized)
          : JSON.stringify({
              site_name: siteName,
              site_code: clip(req.body?.site_code, 100),
              state: clip(req.body?.state, 50).toLowerCase(),
              district,
              block: clip(req.body?.block, 255),
              village: clip(req.body?.village, 255),
              address: clip(req.body?.address, 500),
              capacity: capacity || "",
              added_manually: true,
            }),
        panel_stand: photos.panel_stand || null,
        panel_stand_extra: photos.panel_stand_extra || null,
        inverter_boxes: photos.inverter_boxes || null,
        inverter_boxes_extra: photos.inverter_boxes_extra || null,
        earthing: photos.earthing || null,
        fire_safety: photos.fire_safety || null,
        meter_photo: photos.meter || null,
        bill_photo: photos.bill || null,
        selfie: photos.selfie || null,
        latitude,
        longitude,
      },
    });

    return res.status(201).json({
      success: true,
      message: kind === "post" ? "Post survey saved." : "Pre survey saved.",
      data: withPhotoUrls(req, saved),
    });
  } catch (error) {
    console.error("JAMMU SRT STORE ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Could not save the J&K SRT survey.",
    });
  }
};

export const updateJammuSrtApproval = async (req, res) => {
  try {
    if (!requestCanManageAllWork(req)) {
      return res.status(403).json({
        success: false,
        message: "Only an admin or a manager can approve or reject a survey.",
      });
    }
    const id = String(req.params.id || "").trim();
    if (!/^\d+$/.test(id)) {
      return res.status(422).json({ success: false, message: "Survey id is required." });
    }
    const existing = await prisma.jammuSrtSurvey.findUnique({ where: { id: BigInt(id) } });
    if (!existing || !(await surveyVisible(req, existing))) {
      return res.status(404).json({ success: false, message: "Survey not found." });
    }
    const { approval_status, approval_remarks } = req.body || {};
    if (
      Number(approval_status) === AMC_DOC_APPROVAL.REJECTED &&
      !String(approval_remarks || "").trim()
    ) {
      return res.status(422).json({
        success: false,
        message: "Remarks are required when rejecting a survey.",
      });
    }
    const approvalBy =
      String(req.actorUser?.name || req.user?.name || req.user?.email || "").trim() ||
      (isExternalPortalRequest(req) ? "external portal" : resolveJwtUserId(req));
    const data = buildAmcApprovalUpdateData({
      approval_status,
      approval_remarks,
      approval_by: approvalBy,
    });
    const updated = await prisma.jammuSrtSurvey.update({
      where: { id: BigInt(id) },
      data,
    });
    const status = Number(data.approval_status);
    return res.json({
      success: true,
      message:
        status === AMC_DOC_APPROVAL.APPROVED
          ? "Survey approved."
          : status === AMC_DOC_APPROVAL.REJECTED
            ? "Survey rejected. The site can be surveyed again."
            : "Survey set back to pending.",
      data: withPhotoUrls(req, updated),
    });
  } catch (error) {
    const status = error.statusCode || 500;
    console.error("JAMMU SRT APPROVAL ERROR:", error);
    return res.status(status).json({
      success: false,
      message: error.message || "Could not update the survey.",
    });
  }
};

export const downloadJammuSrtImagesZip = async (req, res) => {
  try {
    const id = String(req.params.id || "").trim();
    if (!/^\d+$/.test(id)) {
      return res.status(422).json({ success: false, message: "Survey id is required." });
    }
    const row = await prisma.jammuSrtSurvey.findUnique({ where: { id: BigInt(id) } });
    if (!row || !(await surveyVisible(req, row))) {
      return res.status(404).json({ success: false, message: "Survey not found." });
    }
    const entries = Object.entries(PHOTO_COLUMNS)
      .map(([field, column]) => ({ field, stored: row[column] || "" }))
      .filter((item) => item.stored);
    if (!entries.length) {
      return res.status(404).json({ success: false, message: "No photos found for this survey." });
    }
    const safeName = String(row.site_code || row.site_name || id)
      .trim()
      .replace(/[^a-zA-Z0-9._-]+/g, "_")
      .slice(0, 80);
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", `attachment; filename="${safeName || "srt"}.zip"`);
    const { default: archiver } = await import("archiver");
    const archive = archiver("zip", { zlib: { level: 6 } });
    archive.on("error", (err) => {
      console.error("JAMMU SRT ZIP ERROR:", err);
      if (!res.headersSent) {
        res.status(500).json({ success: false, message: "Could not build the photo ZIP." });
      }
    });
    archive.pipe(res);
    for (const entry of entries) {
      const buffer = await readStoredFileBuffer(entry.stored);
      if (buffer?.length) {
        const ext = String(entry.stored).match(/\.([a-zA-Z0-9]+)$/)?.[1] || "jpg";
        archive.append(buffer, { name: `${entry.field}.${ext}` });
      }
    }
    await archive.finalize();
  } catch (error) {
    console.error("JAMMU SRT ZIP ERROR:", error);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: "Could not download the survey photos.",
      });
    }
  }
};

const countBy = (rows, keyFn) => {
  const map = new Map();
  rows.forEach((row) => {
    const key = keyFn(row) || "Not set";
    map.set(key, (map.get(key) || 0) + 1);
  });
  return [...map.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
};

export const jammuSrtReport = async (req, res) => {
  try {
    const where = await surveyListWhere(req);
    const rows = await prisma.jammuSrtSurvey.findMany({
      where,
      orderBy: [{ id: "desc" }],
    });
    const serialized = rows.map((row) => withPhotoUrls(req, row));
    const tally = (status) =>
      serialized.filter((row) => Number(row.approval_status ?? 0) === status).length;
    return res.json({
      success: true,
      data: {
        total: serialized.length,
        pending: tally(AMC_DOC_APPROVAL.PENDING),
        approved: tally(AMC_DOC_APPROVAL.APPROVED),
        rejected: tally(AMC_DOC_APPROVAL.REJECTED),
        installed: serialized.filter((row) => row.external_site_id).length,
        added: serialized.filter((row) => !row.external_site_id).length,
        by_district: countBy(serialized, (row) => row.district),
        by_surveyor: countBy(serialized, (row) => row.surveyed_by),
        by_state: countBy(serialized, (row) => row.state),
        by_department: countBy(serialized, (row) => row.department),
        recent: serialized.slice(0, 12),
        rows: serialized,
      },
    });
  } catch (error) {
    console.error("JAMMU SRT REPORT ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Could not load the J&K SRT report.",
    });
  }
};
