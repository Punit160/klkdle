import express from "express";
import { persistObjectUploads } from "../../Middleware/objectUploadMiddleware.js";
import { jammuPreSurveyUpload } from "../../Middleware/jammuPreUploadMiddleware.js";
import {
  requireAnyPortalPermission,
  requirePortalPermission,
} from "../../Middleware/requirePortalPermission.js";
import { requireAdminOrPortalManager } from "../../Middleware/requireUserMasterAdmin.js";
import {
  downloadJammuPreImagesZip,
  jammuPreReport,
  listJammuPreSurveys,
  storeJammuPreSurvey,
  updateJammuPreApproval,
  viewJammuPreSurvey,
} from "../../Controller/DLE-Controller/Jammu-Pre/jammu-pre-controller.js";

const router = express.Router();
const canRead = requirePortalPermission("portal.jammu.pre.read");
const canAdd = requirePortalPermission("portal.jammu.pre.add");
const canOpen = requireAnyPortalPermission(["portal.jammu.pre.read", "portal.jammu.pre.add"]);

router.get("/list", canRead, listJammuPreSurveys);
router.get("/report", canRead, jammuPreReport);
router.post("/store", canAdd, jammuPreSurveyUpload, persistObjectUploads, storeJammuPreSurvey);
router.get("/:id/images", canOpen, downloadJammuPreImagesZip);
router.patch("/:id/approval", canRead, requireAdminOrPortalManager, updateJammuPreApproval);
router.get("/:id", canOpen, viewJammuPreSurvey);

export default router;
