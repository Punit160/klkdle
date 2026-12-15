import express from "express";
import { persistObjectUploads } from "../../Middleware/objectUploadMiddleware.js";
import { jammuSrtSurveyUpload } from "../../Middleware/jammuSrtUploadMiddleware.js";
import {
  requireAnyPortalPermission,
  requirePortalPermission,
} from "../../Middleware/requirePortalPermission.js";
import {
  downloadJammuSrtImagesZip,
  jammuSrtReport,
  listJammuSrtAssignees,
  listJammuSrtAssignmentTable,
  listJammuSrtSites,
  listJammuSrtSurveys,
  saveJammuSrtAssignments,
  storeJammuSrtSurvey,
  updateJammuSrtApproval,
  viewJammuSrtSurvey,
} from "../../Controller/DLE-Controller/Jammu-SRT/jammu-srt-controller.js";
import { requireAdminOrPortalManager } from "../../Middleware/requireUserMasterAdmin.js";

const router = express.Router();
const canRead = requirePortalPermission("portal.jammu.srt.read");
const canAdd = requirePortalPermission("portal.jammu.srt.add");
const canOpen = requireAnyPortalPermission([
  "portal.jammu.srt.read",
  "portal.jammu.srt.add",
]);

router.get("/sites", canOpen, listJammuSrtSites);
router.get("/assignees", canRead, requireAdminOrPortalManager, listJammuSrtAssignees);
router.get("/assignments", canOpen, listJammuSrtAssignmentTable);
router.put("/assignments", canRead, requireAdminOrPortalManager, saveJammuSrtAssignments);
router.get("/list", canRead, listJammuSrtSurveys);
router.get("/report", canRead, jammuSrtReport);
router.post("/store", canAdd, jammuSrtSurveyUpload, persistObjectUploads, storeJammuSrtSurvey);
router.get("/:id/images", canOpen, downloadJammuSrtImagesZip);
router.patch("/:id/approval", canRead, requireAdminOrPortalManager, updateJammuSrtApproval);
router.get("/:id", canOpen, viewJammuSrtSurvey);

export default router;
