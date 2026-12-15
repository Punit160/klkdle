import express from "express";

import {

  getAmcDocumentsForApproval,

  updateAmcApprovalStatus,

} from "../../Controller/DLE-Controller/amc-approval-controller.js";

import { getAllDistricts as getBiharDistricts, getAmcDocuments as getBiharAmcDocuments, createAmcDocument as createBiharAmcDocument } from "../../Controller/DLE-Controller/Bihar-SSL/Bihar_amc_controller.js";

import { getAllDistricts as getUpDistricts, getAmcDocuments as getUpAmcDocuments, createAmcDocument as createUpAmcDocument } from "../../Controller/DLE-Controller/UP-SSL/UP_amc_controller.js";

import { biharAmcUpload } from "../../Middleware/biharAmcUploadMiddleware.js";

import { upAmcUpload } from "../../Middleware/upAmcUploadMiddleware.js";

import { attachPortalCompanyOrSkipRouter } from "../../Utils/portalCompany.js";

import {

  portalExternalAuth,

  requireExternalApproveApi,

  requirePortalApiScope,

  bindPortalWriteActor,

} from "../../Middleware/portalExternalAuth.js";



/** External portal AMC API — API key + secret; approve not via DLE JWT roles. */

export const createAmcApprovalRouter = (region) => {

  const router = express.Router();

  const getAmcDocuments = region === "up" ? getUpAmcDocuments : getBiharAmcDocuments;
  const getAllDistricts = region === "up" ? getUpDistricts : getBiharDistricts;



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

  const createDocument = region === "up" ? createUpAmcDocument : createBiharAmcDocument;
  const upload = region === "up" ? upAmcUpload : biharAmcUpload;

  router.post("/store", ...writeStack, ...upload, bindPortalWriteActor, createDocument);
  if (region === "up") {
    router.post("/create", ...writeStack, ...upload, bindPortalWriteActor, createDocument);
  }



  router.get("/get", ...readStack, getAmcDocuments);

  router.get("/view", ...readStack, getAmcDocuments);

  router.get("/dashboard/district", ...readStack, getAllDistricts);



  router.post(

    "/approval/status",

    portalExternalAuth,

    requireExternalApproveApi,

    updateAmcApprovalStatus(region)

  );

  router.get(

    "/approval/list",

    portalExternalAuth,

    requirePortalApiScope("read"),

    getAmcDocumentsForApproval(region)

  );

  router.get("/approval/pending", portalExternalAuth, requirePortalApiScope("read"), (req, res, next) => {

    if (req.query.approval_status == null || req.query.approval_status === "") {

      req.query.approval_status = String(0);

    }

    return getAmcDocumentsForApproval(region)(req, res, next);

  });



  return router;

};


