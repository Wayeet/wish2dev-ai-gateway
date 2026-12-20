import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env.config.js';
import { brandingService } from '../services/branding.service.js';
import { HttpError } from '../utils/http-error.util.js';

/** Upload von Branding-Assets (Logos, Favicon) direkt ins Assets-Verzeichnis. */
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(env.BRANDING_ASSETS_DIR, { recursive: true });
    cb(null, env.BRANDING_ASSETS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const base = path
      .basename(file.originalname, ext)
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'asset';
    cb(null, `${base}-${Date.now().toString(36)}${ext}`);
  },
});

export const brandingAssetUpload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!brandingService.allowedExtensions.has(ext)) {
      return cb(HttpError.badRequest(`Dateityp ${ext || '(unbekannt)'} ist nicht erlaubt`));
    }
    cb(null, true);
  },
}).single('file');
