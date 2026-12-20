import { Router } from 'express';
import { brandingController } from '../controllers/branding.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { brandingAssetUpload } from '../middlewares/multer.middleware.js';
import { requireAdmin } from '../middlewares/permission.middleware.js';

export const brandingRoutes = Router();

brandingRoutes.get('/', brandingController.getPublic);
brandingRoutes.get('/config', requireAuth, requireAdmin, brandingController.getRaw);
brandingRoutes.put('/config', requireAuth, requireAdmin, brandingController.save);
brandingRoutes.post('/assets', requireAuth, requireAdmin, brandingAssetUpload, brandingController.upload);
brandingRoutes.delete('/assets/:name', requireAuth, requireAdmin, brandingController.deleteAsset);
