import express from "express";
import { attachPortalCompanyOrSkipRouter } from "../../Utils/portalCompany.js";
import { persistObjectUploads } from "../../Middleware/objectUploadMiddleware.js";
import {
  jammuPreSignatureUpload,
  jammuPreSurveyUpload,
} from "../../Middleware/jammuPreUploadMiddleware.js";
import {
  bindPortalWriteActor,
  portalExternalAuth,
  requireExternalApproveApi,
  requirePortalApiScope,
} from "../../Middleware/portalExternalAuth.js";
import {
  downloadJammuPreImagesZip,
  downloadJammuPreSignatureFile,
  getJammuPreSignature,
  jammuPreReport,
  listJammuPreSurveys,
  saveJammuPreSignature,
  storeJammuPreSurvey,
  updateJammuPreApproval,
  viewJammuPreSurvey,
} from "../../Controller/DLE-Controller/Jammu-Pre/jammu-pre-controller.js";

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
  return updateJammuPreApproval(req, res, next);
};

router.get("/list", ...readStack, listJammuPreSurveys);
router.get("/report", ...readStack, jammuPreReport);
router.get("/signature", ...readStack, getJammuPreSignature);
router.get("/signature/file", ...readStack, downloadJammuPreSignatureFile);
router.post(
  "/signature",
  ...approveStack,
  jammuPreSignatureUpload,
  persistObjectUploads,
  saveJammuPreSignature
);
router.post(
  "/store",
  ...writeStack,
  jammuPreSurveyUpload,
  persistObjectUploads,
  bindPortalWriteActor,
  storeJammuPreSurvey
);
router.post("/approval/status", ...approveStack, approvalFromBody);
router.get("/:id/images", ...readStack, downloadJammuPreImagesZip);
router.post("/:id/approval", ...approveStack, updateJammuPreApproval);
router.patch("/:id/approval", ...approveStack, updateJammuPreApproval);
router.get("/:id", ...readStack, viewJammuPreSurvey);

export default router;
