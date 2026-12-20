import { Router } from 'express';
import { createUserSchema, updateUserSchema, userController } from '../controllers/user.controller.js';
import { requireAdmin } from '../middlewares/permission.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

/** Benutzerverwaltung des Dashboards – nur für Administratoren. */
export const userRoutes = Router();

userRoutes.use(requireAdmin);
userRoutes.get('/', userController.list);
userRoutes.post('/', validateBody(createUserSchema), userController.create);
userRoutes.put('/:id', validateBody(updateUserSchema), userController.update);
userRoutes.delete('/:id', userController.remove);
