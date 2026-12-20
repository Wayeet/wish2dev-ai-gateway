import { Router } from 'express';
import { brandingController } from '../controllers/branding.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { brandingAssetUpload } from '../middlewares/multer.middleware.js';
import { requireBrandingAccess } from '../middlewares/permission.middleware.js';

export const brandingRoutes = Router();

brandingRoutes.get('/', brandingController.getPublic);
brandingRoutes.get('/config', requireAuth, requireBrandingAccess, brandingController.getRaw);
brandingRoutes.put('/config', requireAuth, requireBrandingAccess, brandingController.save);
brandingRoutes.post('/assets', requireAuth, requireBrandingAccess, brandingAssetUpload, brandingController.upload);
brandingRoutes.delete('/assets/:name', requireAuth, requireBrandingAccess, brandingController.deleteAsset);
