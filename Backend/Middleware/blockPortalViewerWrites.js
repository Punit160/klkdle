const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const viewerOnly = (req) => {
  const kinds = req.portalRoleKinds || [];
  return kinds.includes("viewer") && !kinds.includes("manager") && !kinds.includes("dle");
};

/** A viewer role can open module data. It cannot create, edit, or delete it. */
export const blockPortalViewerWrites = (req, res, next) => {
  if (READ_METHODS.has(req.method) || !viewerOnly(req)) return next();
  return res.status(403).json({
    success: false,
    message: "Viewers can only view data.",
  });
};
