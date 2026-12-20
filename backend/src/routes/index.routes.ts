import { Router } from 'express';
import { healthController } from '../controllers/health.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { authRoutes } from './auth.routes.js';
import { brandingRoutes } from './branding.routes.js';
import { litellmRoutes } from './litellm.routes.js';
import { userRoutes } from './user.routes.js';

export const apiRoutes = Router();

apiRoutes.get('/health', healthController.live);
apiRoutes.get('/health/ready', healthController.ready);

apiRoutes.use('/auth', authRoutes);
apiRoutes.use('/branding', brandingRoutes);
apiRoutes.use('/users', requireAuth, userRoutes);
apiRoutes.use('/', requireAuth, litellmRoutes);
