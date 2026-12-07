import prisma from "../Config/Prisma.js";
import { applyPortalAccess } from "../Middleware/requirePortalPermission.js";
import {
  buildCreatedByDocumentWhere,
  buildCreatedByUploadInclude,
  resolveJwtUserId,
  resolveRequestUserId,
} from "./requestUser.js";
import { requestSeesAllPortalData } from "./userRoles.js";
import { safeZipBase, sendStoredFilesZip, storedFileEntry } from "./sendStoredZip.js";

const parentDelegate = (stateKey) =>
  stateKey === "up" ? prisma.upSslAmcDocument : prisma.biharSslAmcDocument;

const locationKey = (district, block, panchayat) =>
  [district, block, panchayat].map((value) => String(value || "").trim().toLowerCase()).join("|");

export const downloadSslDocumentsZip = (stateKey) => async (req, res) => {
  try {
    const district = String(req.query.district || "").trim();
    const block = String(req.query.block || "").trim();
    const panchayat = String(req.query.panchayat || "").trim();
    if (!district) {
      return res.status(422).json({
        success: false,
        message: "District is required to download documents.",
      });
    }

    const portalCompanyId = req.portalCompanyId ? String(req.portalCompanyId).trim() : "";
    const jwtUserId = resolveJwtUserId(req);
    const userId = resolveRequestUserId(req);
    if (jwtUserId) await applyPortalAccess(req);

    let documentWhere;
    let uploadInclude;
    if (jwtUserId && requestSeesAllPortalData(req)) {
      documentWhere = {};
      uploadInclude = true;
    } else if (jwtUserId || userId) {
      documentWhere = buildCreatedByDocumentWhere(userId);
      uploadInclude = buildCreatedByUploadInclude(userId);
    } else if (portalCompanyId) {
      documentWhere = { company_id: portalCompanyId };
      uploadInclude = true;
    } else {
      return res.status(401).json({ success: false, message: "Login required." });
    }

    const parents = await parentDelegate(stateKey).findMany({
      where: documentWhere,
      include: { uploadDocuments: uploadInclude },
    });
    const wanted = locationKey(district, block, panchayat);
    const matched = parents.filter(
      (parent) => locationKey(parent.district, parent.block, parent.panchayat) === wanted
    );

    const files = [];
    matched.forEach((parent) => {
      (parent.uploadDocuments || []).forEach((upload) => {
        const id = upload.id?.toString?.() || files.length + 1;
        const amc = storedFileEntry(upload.amc_document, `amc-${id}`);
        const invoice = storedFileEntry(upload.invoice_document, `invoice-${id}`);
        if (amc) files.push(amc);
        if (invoice) files.push(invoice);
      });
    });

    const place = [panchayat || block || district].filter(Boolean).join("-");
    return sendStoredFilesZip(res, {
      filename: `${safeZipBase(place, "documents")}.zip`,
      files,
      emptyMessage: "No documents found for this location.",
    });
  } catch (error) {
    console.error("SSL DOCUMENT ZIP ERROR:", error);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: "Could not download the documents.",
      });
    }
  }
};
