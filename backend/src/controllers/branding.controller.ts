import type { Request, Response } from 'express';
import { brandingService } from '../services/branding.service.js';
import { HttpError } from '../utils/http-error.util.js';

export const brandingController = {
  /** Öffentlich – wird bereits auf der Login-Seite benötigt. */
  getPublic(_req: Request, res: Response) {
    res.setHeader('Cache-Control', 'no-cache');
    res.json(brandingService.getPublic());
  },

  /** Rohkonfiguration (Dateinamen statt URLs) für den Admin-Editor. */
  getRaw(_req: Request, res: Response) {
    res.json({ config: brandingService.get(), assets: brandingService.listAssets() });
  },

  save(req: Request, res: Response) {
    const config = brandingService.save(req.body);
    res.json({ config });
  },

  upload(req: Request, res: Response) {
    if (!req.file) throw HttpError.badRequest('Keine Datei hochgeladen');
    res.status(201).json({ asset: brandingService.listAssets().find((a) => a.name === req.file!.filename) });
  },

  deleteAsset(req: Request, res: Response) {
    brandingService.deleteAsset(String(req.params.name));
    res.status(204).end();
  },
};
