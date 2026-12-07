import { objectUploadFields } from "./objectUploadMiddleware.js";

const PHOTO_FIELDS = [
  "panel_stand",
  "panel_stand_extra",
  "inverter_boxes",
  "inverter_boxes_extra",
  "earthing",
  "fire_safety",
  "meter",
  "bill",
  "selfie",
];

const MAX_FILE_BYTES = 12 * 1024 * 1024;

export const jammuSrtSurveyUpload = objectUploadFields(
  PHOTO_FIELDS.map((name) => ({ name, maxCount: 1, prefix: "jammusrt" })),
  { maxFileSize: MAX_FILE_BYTES }
);
