import { Router } from 'express';
import { budgetController, updateBudgetSchema } from '../controllers/budget.controller.js';
import { dashboardController } from '../controllers/dashboard.controller.js';
import {
  guardrailController,
  setAssignmentsSchema,
  toggleGuardrailSchema,
} from '../controllers/guardrail.controller.js';
import { modelController } from '../controllers/model.controller.js';
import { usageController } from '../controllers/usage.controller.js';
import { requirePermission } from '../middlewares/permission.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

/** Alle Routen, die Daten aus LiteLLM lesen oder schreiben. */
export const litellmRoutes = Router();

litellmRoutes.get('/dashboard', requirePermission('dashboard.view'), dashboardController.overview);
litellmRoutes.get('/usage', requirePermission('usage.view'), usageController.report);

litellmRoutes.get('/budgets', requirePermission('spending.view'), budgetController.list);
litellmRoutes.put(
  '/budgets/:type/:id',
  requirePermission('spending.edit'),
  validateBody(updateBudgetSchema),
  budgetController.update,
);

litellmRoutes.get('/guardrails', requirePermission('guardrails.view'), guardrailController.overview);
litellmRoutes.post(
  '/guardrails/toggle',
  requirePermission('guardrails.edit'),
  validateBody(toggleGuardrailSchema),
  guardrailController.toggle,
);
litellmRoutes.put(
  '/guardrails/assignments',
  requirePermission('guardrails.edit'),
  validateBody(setAssignmentsSchema),
  guardrailController.setAssignments,
);

litellmRoutes.get('/models', requirePermission('models.view'), modelController.list);
