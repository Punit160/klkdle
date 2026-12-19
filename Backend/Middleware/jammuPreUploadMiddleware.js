import { objectUploadFields } from "./objectUploadMiddleware.js";

const PHOTO_FIELDS = ["terrace_image", "meter_image", "bill_image"];

export const jammuPreSurveyUpload = objectUploadFields(
  PHOTO_FIELDS.map((name) => ({ name, maxCount: 1, prefix: "jammupre" })),
  { maxFileSize: 12 * 1024 * 1024 }
);

export const jammuPreSignatureUpload = objectUploadFields(
  [{ name: "signature_image", maxCount: 1, prefix: "jammupre" }],
  { maxFileSize: 4 * 1024 * 1024 }
);
