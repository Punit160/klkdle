import prisma from "../../../Config/Prisma.js";
import { readStoredFileBuffer } from "../../../Utils/objectStorage.js";
import { resolveStoredFileUrl } from "../../../Utils/publicUrl.js";
import { resolveJwtUserId } from "../../../Utils/requestUser.js";
import { sendStoredFilesZip, storedFileEntry } from "../../../Utils/sendStoredZip.js";
import {
  AMC_DOC_APPROVAL,
  buildAmcApprovalUpdateData,
  serializeAmcApprovalFields,
} from "../../../Utils/amcApproval.js";
import {
  isExternalPortalRequest,
  requestCanManageAllWork,
  requestSeesAllPortalData,
} from "../../../Utils/userRoles.js";

const clip = (value, max) => String(value ?? "").trim().slice(0, max);
const flag = (value) =>
  value === true || value === 1 || value === "1" || value === "true" || value === "yes" ? 1 : 0;

const METER_TYPES = new Set(["smart", "normal", "none"]);
const METER_SUPPLY = new Set(["lt", "ht"]);
const METER_STATUS = new Set(["functional", "non_functional"]);
const BILLING = new Set(["metered", "flat"]);
const CONNECTIONS = new Set(["1_phase", "3_phase", "ht"]);
const SUBSTATIONS = new Set(["dedicated", "common"]);
const STATES = new Set(["jammu", "kashmir"]);

const PHOTO_COLUMNS = {
  terrace_image: "terrace_image",
  meter_image: "meter_image",
  bill_image: "bill_image",
};

const siteKeyOf = (building, district, state) =>
  [building, district, state]
    .map((value) => String(value || "").trim().toLowerCase().replace(/\s+/g, " "))
    .join("|")
    .slice(0, 255);

const companyIdFor = async (req) => {
  if (isExternalPortalRequest(req)) {
    return String(req.portalCompanyId || "").trim() || "KLK19022025";
  }
  const id = resolveJwtUserId(req);
  if (id && /^\d+$/.test(String(id))) {
    const user = await prisma.user.findUnique({
      where: { id: BigInt(id) },
      select: { company_id: true },
    });
    const company = String(user?.company_id || "").trim();
    if (company) return company;
  }
  return "KLK19022025";
};

const visibleUserIds = async (req) => {
  if (isExternalPortalRequest(req) || requestSeesAllPortalData(req)) return null;
  const me = resolveJwtUserId(req);
  const ids = new Set([String(me || "")]);
  if (me && /^\d+$/.test(String(me))) {
    const children = await prisma.user.findMany({
      where: { parent_user_id: BigInt(me) },
      select: { id: true },
    });
    children.forEach((child) => ids.add(String(child.id)));
  }
  return [...ids].filter(Boolean);
};

const withPhotos = (req, row) => {
  const photos = {};
  for (const [field, column] of Object.entries(PHOTO_COLUMNS)) {
    const stored = row[column] || "";
    photos[field] = stored ? { path: stored, url: resolveStoredFileUrl(req, stored) } : null;
  }
  return {
    id: row.id?.toString?.() ?? String(row.id),
    company_id: row.company_id,
    user_id: row.user_id,
    surveyed_by: row.surveyed_by,
    state: row.state,
    district: row.district,
    department: row.department,
    building_name: row.building_name,
    address: row.address,
    latitude: row.latitude,
    longitude: row.longitude,
    nodal_name: row.nodal_name,
    nodal_designation: row.nodal_designation,
    nodal_contact: row.nodal_contact,
    consumer_id: row.consumer_id,
    consumer_name: row.consumer_name,
    sanctioned_load: row.sanctioned_load,
    shadow_free_area: row.shadow_free_area,
    substation_type: row.substation_type,
    substation_capacity: row.substation_capacity,
    meter_type: row.meter_type,
    meter_supply: row.meter_supply,
    meter_status: row.meter_status,
    billing_basis: row.billing_basis,
    average_consumption: row.average_consumption,
    connected_load: row.connected_load,
    connection_type: row.connection_type,
    existing_spp: row.existing_spp,
    existing_spp_detail: row.existing_spp_detail,
    proposed_capacity: row.proposed_capacity,
    photos,
    photo_count: Object.values(photos).filter((photo) => photo?.path).length,
    ...serializeAmcApprovalFields(row),
    created_at: row.created_at,
  };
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

const serializeSignature = (req, row) => ({
  signature_image: row?.signature_image || "",
  signature_url: row?.signature_image ? resolveStoredFileUrl(req, row.signature_image) : "",
  uploaded_by: row?.uploaded_by || "",
  updated_at: row?.updated_at || null,
});

const signatureImageType = (buffer, stored) => {
  if (buffer?.[0] === 0x89 && buffer?.[1] === 0x50) return "image/png";
  if (buffer?.[0] === 0xff && buffer?.[1] === 0xd8) return "image/jpeg";
  const name = String(stored || "").toLowerCase();
  if (name.endsWith(".png")) return "image/png";
  return "image/jpeg";
};

export const getJammuPreSignature = async (req, res) => {
  try {
    const companyId = await companyIdFor(req);
    const row = await prisma.jammuPreSignature.findUnique({ where: { company_id: companyId } });
    return res.json({ success: true, data: serializeSignature(req, row) });
  } catch (error) {
    console.error("JAMMU PRE SIGNATURE GET ERROR:", error);
    return res.status(500).json({ success: false, message: "Could not load the firm signature." });
  }
};

export const downloadJammuPreSignatureFile = async (req, res) => {
  try {
    const companyId = await companyIdFor(req);
    const row = await prisma.jammuPreSignature.findUnique({ where: { company_id: companyId } });
    if (!row?.signature_image) {
      return res.status(404).json({ success: false, message: "No firm signature uploaded." });
    }
    const buffer = await readStoredFileBuffer(row.signature_image);
    if (!buffer?.length) {
      return res.status(404).json({ success: false, message: "No firm signature uploaded." });
    }
    res.setHeader("Content-Type", signatureImageType(buffer, row.signature_image));
    res.setHeader("Cache-Control", "private, max-age=60");
    return res.send(buffer);
  } catch (error) {
    console.error("JAMMU PRE SIGNATURE FILE ERROR:", error);
    return res.status(500).json({ success: false, message: "Could not open the firm signature." });
  }
};

export const saveJammuPreSignature = async (req, res) => {
  try {
    if (!requestCanManageAllWork(req)) {
      return res.status(403).json({
        success: false,
        message: "Only an admin or a manager can upload the firm signature.",
      });
    }
    const file = req.files?.signature_image?.[0];
    const stored = file?.storedPath || "";
    const mime = String(file?.mimetype || "").toLowerCase();
    const name = String(file?.originalname || stored).toLowerCase();
    const imageOk =
      mime === "image/png" ||
      mime === "image/jpeg" ||
      mime === "image/jpg" ||
      /\.(png|jpe?g)$/.test(name);
    if (!stored || !imageOk) {
      return res.status(422).json({ success: false, message: "Upload a PNG or JPG signature." });
    }
    const companyId = await companyIdFor(req);
    const uploadedBy =
      clip(req.actorUser?.name || req.user?.name || req.user?.email, 255) ||
      (isExternalPortalRequest(req) ? "external portal" : resolveJwtUserId(req));
    const row = await prisma.jammuPreSignature.upsert({
      where: { company_id: companyId },
      create: {
        company_id: companyId,
        signature_image: stored,
        uploaded_by: uploadedBy,
      },
      update: {
        signature_image: stored,
        uploaded_by: uploadedBy,
        updated_at: new Date(),
      },
    });
    return res.json({
      success: true,
      message: "Firm signature saved.",
      data: serializeSignature(req, row),
    });
  } catch (error) {
    console.error("JAMMU PRE SIGNATURE SAVE ERROR:", error);
    return res.status(500).json({ success: false, message: "Could not save the firm signature." });
  }
};

export const listJammuPreSurveys = async (req, res) => {
  try {
    const where = await surveyListWhere(req);
    const rows = await prisma.jammuPreSurvey.findMany({ where, orderBy: [{ id: "desc" }] });
    return res.json({ success: true, data: rows.map((row) => withPhotos(req, row)) });
  } catch (error) {
    console.error("JAMMU PRE LIST ERROR:", error);
    return res.status(500).json({ success: false, message: "Could not load pre surveys." });
  }
};

export const viewJammuPreSurvey = async (req, res) => {
  try {
    const id = String(req.params.id || "").trim();
    if (!/^\d+$/.test(id)) {
      return res.status(404).json({ success: false, message: "Survey not found." });
    }
    const row = await prisma.jammuPreSurvey.findUnique({ where: { id: BigInt(id) } });
    if (!row || !(await surveyVisible(req, row))) {
      return res.status(404).json({ success: false, message: "Survey not found." });
    }
    return res.json({ success: true, data: withPhotos(req, row) });
  } catch (error) {
    console.error("JAMMU PRE VIEW ERROR:", error);
    return res.status(500).json({ success: false, message: "Could not open this survey." });
  }
};

export const storeJammuPreSurvey = async (req, res) => {
  try {
    const userId = resolveJwtUserId(req);
    if (!userId) return res.status(401).json({ success: false, message: "Login required." });

    const state = clip(req.body?.state, 20).toLowerCase();
    const district = clip(req.body?.district, 255);
    const department = clip(req.body?.department, 255);
    const building = clip(req.body?.building_name, 255);
    const address = clip(req.body?.address, 2000);
    if (!STATES.has(state) || !district || !department || !building || !address) {
      return res.status(422).json({
        success: false,
        message: "Department, building, address, district, and Jammu or Kashmir are required.",
      });
    }

    const companyId = await companyIdFor(req);
    const siteKey = siteKeyOf(building, district, state);
    const openSurvey = await prisma.jammuPreSurvey.findFirst({
      where: {
        company_id: companyId,
        site_key: siteKey,
        approval_status: { not: AMC_DOC_APPROVAL.REJECTED },
      },
      select: { approval_status: true },
    });
    if (openSurvey) {
      const statusLabel =
        Number(openSurvey.approval_status) === AMC_DOC_APPROVAL.APPROVED ? "approved" : "pending";
      return res.status(422).json({
        success: false,
        message: `This building already has a ${statusLabel} pre survey. Survey it again only after that survey is rejected.`,
      });
    }

    const nodalName = clip(req.body?.nodal_name, 255);
    const nodalContact = clip(req.body?.nodal_contact, 20).replace(/\D/g, "").slice(0, 10);
    if (!nodalName || nodalContact.length !== 10) {
      return res.status(422).json({
        success: false,
        message: "Nodal officer name and a 10-digit contact number are required.",
      });
    }

    const consumerId = clip(req.body?.consumer_id, 100);
    const consumerName = clip(req.body?.consumer_name, 255);
    const sanctionedLoad = clip(req.body?.sanctioned_load, 50);
    const shadowArea = clip(req.body?.shadow_free_area, 50);
    const substationType = clip(req.body?.substation_type, 20).toLowerCase();
    const substationCapacity = clip(req.body?.substation_capacity, 50);
    if (!consumerId || !consumerName || !sanctionedLoad || !shadowArea || !substationCapacity) {
      return res.status(422).json({
        success: false,
        message: "Consumer ID, consumer name, sanctioned load, shadow-free area, and substation capacity are required.",
      });
    }
    if (!SUBSTATIONS.has(substationType)) {
      return res.status(422).json({ success: false, message: "Select dedicated or common substation." });
    }

    const meterType = clip(req.body?.meter_type, 20).toLowerCase();
    if (!METER_TYPES.has(meterType)) {
      return res.status(422).json({ success: false, message: "Select the meter type." });
    }
    const meterSupply = clip(req.body?.meter_supply, 10).toLowerCase();
    const meterStatus = clip(req.body?.meter_status, 20).toLowerCase();
    if (meterType !== "none") {
      if (!METER_SUPPLY.has(meterSupply) || !METER_STATUS.has(meterStatus)) {
        return res.status(422).json({
          success: false,
          message: "For an installed meter, select LT or HT and whether it is functional.",
        });
      }
    }

    const billing = clip(req.body?.billing_basis, 20).toLowerCase();
    if (!BILLING.has(billing)) {
      return res.status(422).json({ success: false, message: "Select metered or flat-rate billing." });
    }
    const averageConsumption = clip(req.body?.average_consumption, 50);
    const connectedLoad = clip(req.body?.connected_load, 50);
    if (billing === "metered" && !averageConsumption) {
      return res.status(422).json({ success: false, message: "Enter the average energy consumption in kWh." });
    }
    if (billing === "flat" && !connectedLoad) {
      return res.status(422).json({ success: false, message: "Enter the connected load in kW for unmetered billing." });
    }

    const connectionType = clip(req.body?.connection_type, 20).toLowerCase();
    if (!CONNECTIONS.has(connectionType)) {
      return res.status(422).json({ success: false, message: "Select 1 phase, 3 phase, or HT connection." });
    }

    const existingSpp = flag(req.body?.existing_spp);
    const existingDetail = clip(req.body?.existing_spp_detail, 255);
    if (existingSpp && !existingDetail) {
      return res.status(422).json({
        success: false,
        message: "Enter the type and capacity of the solar plant already installed.",
      });
    }
    const proposed = clip(req.body?.proposed_capacity, 50);
    if (!proposed) {
      return res.status(422).json({ success: false, message: "Enter the proposed solar capacity in kWp." });
    }

    const latitude = clip(req.body?.latitude, 50);
    const longitude = clip(req.body?.longitude, 50);
    if (!latitude || !longitude) {
      return res.status(422).json({
        success: false,
        message: "Turn on GPS and take the photos so the building coordinates are saved.",
      });
    }

    const terrace = req.files?.terrace_image?.[0]?.storedPath || "";
    const meter = req.files?.meter_image?.[0]?.storedPath || "";
    const bill = req.files?.bill_image?.[0]?.storedPath || "";
    if (!terrace) {
      return res.status(422).json({
        success: false,
        message: "Terrace photo is required.",
      });
    }

    const actor = await prisma.user.findUnique({
      where: { id: BigInt(userId) },
      select: { name: true },
    });

    const saved = await prisma.jammuPreSurvey.create({
      data: {
        company_id: companyId,
        user_id: String(userId),
        surveyed_by: clip(actor?.name, 255) || null,
        site_key: siteKey,
        state,
        district,
        department,
        building_name: building,
        address,
        latitude,
        longitude,
        nodal_name: nodalName,
        nodal_designation: clip(req.body?.nodal_designation, 255) || null,
        nodal_contact: nodalContact,
        consumer_id: consumerId,
        consumer_name: consumerName,
        sanctioned_load: sanctionedLoad,
        shadow_free_area: shadowArea,
        substation_type: substationType,
        substation_capacity: substationCapacity,
        meter_type: meterType,
        meter_supply: meterType === "none" ? null : meterSupply,
        meter_status: meterType === "none" ? null : meterStatus,
        billing_basis: billing,
        average_consumption: billing === "metered" ? averageConsumption : null,
        connected_load: billing === "flat" ? connectedLoad : null,
        connection_type: connectionType,
        existing_spp: existingSpp,
        existing_spp_detail: existingSpp ? existingDetail : null,
        proposed_capacity: proposed,
        terrace_image: terrace,
        meter_image: meter || null,
        bill_image: bill || null,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Pre survey saved.",
      data: withPhotos(req, saved),
    });
  } catch (error) {
    console.error("JAMMU PRE STORE ERROR:", error);
    return res.status(500).json({ success: false, message: "Could not save the pre survey." });
  }
};

export const updateJammuPreApproval = async (req, res) => {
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
    const existing = await prisma.jammuPreSurvey.findUnique({ where: { id: BigInt(id) } });
    if (!existing) return res.status(404).json({ success: false, message: "Survey not found." });
    const { approval_status, approval_remarks } = req.body || {};
    if (Number(approval_status) === AMC_DOC_APPROVAL.REJECTED && !String(approval_remarks || "").trim()) {
      return res.status(422).json({
        success: false,
        message: "Remarks are required when rejecting a survey.",
      });
    }
    if (
      isExternalPortalRequest(req) &&
      String(existing.company_id || "") !== String(req.portalCompanyId || "")
    ) {
      return res.status(404).json({ success: false, message: "Survey not found." });
    }
    const approvalBy =
      String(req.actorUser?.name || req.user?.name || req.user?.email || "").trim() ||
      (isExternalPortalRequest(req) ? "external portal" : resolveJwtUserId(req));
    const data = buildAmcApprovalUpdateData({
      approval_status,
      approval_remarks,
      approval_by: approvalBy,
    });
    const updated = await prisma.jammuPreSurvey.update({ where: { id: BigInt(id) }, data });
    const status = Number(data.approval_status);
    return res.json({
      success: true,
      message:
        status === AMC_DOC_APPROVAL.APPROVED
          ? "Survey approved."
          : status === AMC_DOC_APPROVAL.REJECTED
            ? "Survey rejected. This building can be surveyed again."
            : "Survey set back to pending.",
      data: withPhotos(req, updated),
    });
  } catch (error) {
    console.error("JAMMU PRE APPROVAL ERROR:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Could not update the survey.",
    });
  }
};

export const downloadJammuPreImagesZip = async (req, res) => {
  try {
    const id = String(req.params.id || "").trim();
    if (!/^\d+$/.test(id)) {
      return res.status(422).json({ success: false, message: "Survey id is required." });
    }
    const row = await prisma.jammuPreSurvey.findUnique({ where: { id: BigInt(id) } });
    if (!row || !(await surveyVisible(req, row))) {
      return res.status(404).json({ success: false, message: "Survey not found." });
    }
    const files = [
      storedFileEntry(row.terrace_image, "terrace"),
      storedFileEntry(row.meter_image, "meter"),
      storedFileEntry(row.bill_image, "electricity-bill"),
    ].filter(Boolean);
    const safeName = String(row.building_name || id)
      .trim()
      .replace(/[^a-zA-Z0-9._-]+/g, "_")
      .slice(0, 80);
    return sendStoredFilesZip(res, {
      filename: `${safeName || "pre-survey"}.zip`,
      files,
      emptyMessage: "No photos found for this survey.",
    });
  } catch (error) {
    console.error("JAMMU PRE ZIP ERROR:", error);
    return res.status(500).json({ success: false, message: "Could not download the photos." });
  }
};

export const jammuPreReport = async (req, res) => {
  try {
    const where = await surveyListWhere(req);
    const rows = await prisma.jammuPreSurvey.findMany({ where, orderBy: [{ id: "desc" }] });
    const serialized = rows.map((row) => withPhotos(req, row));
    const tally = (status) => serialized.filter((row) => Number(row.approval_status ?? 0) === status).length;
    return res.json({
      success: true,
      data: {
        total: serialized.length,
        pending: tally(AMC_DOC_APPROVAL.PENDING),
        approved: tally(AMC_DOC_APPROVAL.APPROVED),
        rejected: tally(AMC_DOC_APPROVAL.REJECTED),
        by_district: countBy(serialized, (row) => row.district),
        by_department: countBy(serialized, (row) => row.department),
        by_surveyor: countBy(serialized, (row) => row.surveyed_by),
        by_state: countBy(serialized, (row) => (row.state === "kashmir" ? "Kashmir" : "Jammu")),
        recent: serialized.slice(0, 12),
      },
    });
  } catch (error) {
    console.error("JAMMU PRE REPORT ERROR:", error);
    return res.status(500).json({ success: false, message: "Could not load the pre survey report." });
  }
};
