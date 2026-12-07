import { readStoredFileBuffer } from "./objectStorage.js";

export const safeZipBase = (value, fallback = "files") => {
  const safe = String(value || "")
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);
  return safe || fallback;
};

const extensionOf = (stored) => {
  const match = String(stored || "").match(/\.([a-zA-Z0-9]+)(?:\?|$)/);
  return match ? match[1].toLowerCase() : "bin";
};

export const storedFileEntry = (stored, name) => {
  const path = String(stored || "").trim();
  if (!path) return null;
  const base = safeZipBase(name, "file");
  const ext = extensionOf(path);
  const filename = base.toLowerCase().endsWith(`.${ext}`) ? base : `${base}.${ext}`;
  return { stored: path, name: filename };
};

/** Stream a ZIP of stored uploads. Sends 404 when every file is missing. */
export const sendStoredFilesZip = async (res, { filename, files, emptyMessage }) => {
  const ready = [];
  const used = new Set();
  for (const file of files || []) {
    if (!file?.stored) continue;
    const buffer = await readStoredFileBuffer(file.stored);
    if (!buffer?.length) continue;
    let name = file.name || `file-${ready.length + 1}`;
    while (used.has(name)) name = `${ready.length + 1}-${name}`;
    used.add(name);
    ready.push({ name, buffer });
  }

  if (!ready.length) {
    return res.status(404).json({
      success: false,
      message: emptyMessage || "No files found to download.",
    });
  }

  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Disposition", `attachment; filename="${filename || "files.zip"}"`);
  const { default: archiver } = await import("archiver");
  const archive = archiver("zip", { zlib: { level: 6 } });
  archive.on("error", (error) => {
    console.error("STORED ZIP ERROR:", error);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: "Could not build the ZIP." });
    }
  });
  archive.pipe(res);
  ready.forEach((file) => archive.append(file.buffer, { name: file.name }));
  await archive.finalize();
};
