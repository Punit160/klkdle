import express from "express";
import { attachPortalCompanyOrSkipRouter } from "../../Utils/portalCompany.js";
import { persistObjectUploads } from "../../Middleware/objectUploadMiddleware.js";
import { jammuSrtSurveyUpload } from "../../Middleware/jammuSrtUploadMiddleware.js";
import {
  bindPortalWriteActor,
  portalExternalAuth,
  requireExternalApproveApi,
  requirePortalApiScope,
} from "../../Middleware/portalExternalAuth.js";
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

const router = express.Router();

const readStack = [
  attachPortalCompanyOrSkipRouter,
  portalExternalAuth,
  requirePortalApiScope("read"),
];

const writeStack = [
  attachPortalCompanyOrSkipRouter,
  portalExternalAuth,
  requirePortalApiScope("write"),
];

const approveStack = [
  attachPortalCompanyOrSkipRouter,
  portalExternalAuth,
  requireExternalApproveApi,
];

const approvalFromBody = (req, res, next) => {
  const id = String(req.body?.id || req.body?.survey_id || "").trim();
  if (!id) {
    return res.status(422).json({ success: false, message: "Survey id is required." });
  }
  req.params.id = id;
  return updateJammuSrtApproval(req, res, next);
};

router.get("/sites", ...readStack, listJammuSrtSites);
router.get("/assignees", ...readStack, listJammuSrtAssignees);
router.get("/assignments", ...readStack, listJammuSrtAssignmentTable);
router.put("/assignments", ...writeStack, saveJammuSrtAssignments);
router.get("/list", ...readStack, listJammuSrtSurveys);
router.get("/report", ...readStack, jammuSrtReport);
router.post(
  "/store",
  ...writeStack,
  jammuSrtSurveyUpload,
  persistObjectUploads,
  bindPortalWriteActor,
  storeJammuSrtSurvey
);
router.post("/approval/status", ...approveStack, approvalFromBody);
router.get("/:id/images", ...readStack, downloadJammuSrtImagesZip);
router.post("/:id/approval", ...approveStack, updateJammuSrtApproval);
router.patch("/:id/approval", ...approveStack, updateJammuSrtApproval);
router.get("/:id", ...readStack, viewJammuSrtSurvey);

export default router;
