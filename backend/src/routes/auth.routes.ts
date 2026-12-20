import { Router } from 'express';
import {
  authController,
  changePasswordSchema,
  loginSchema,
  updateProfileSchema,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { rateLimit } from '../middlewares/rate-limit.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

export const authRoutes = Router();

authRoutes.post('/login', rateLimit({ windowMs: 15 * 60 * 1000, max: 20 }), validateBody(loginSchema), authController.login);
authRoutes.post('/logout', authController.logout);
authRoutes.get('/me', requireAuth, authController.me);
authRoutes.put('/me', requireAuth, validateBody(updateProfileSchema), authController.updateProfile);
authRoutes.post('/me/password', requireAuth, validateBody(changePasswordSchema), authController.changePassword);
