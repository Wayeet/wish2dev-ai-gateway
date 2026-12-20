import type { Request, Response } from 'express';
import { z } from 'zod';
import { budgetService, type BudgetTargetType } from '../services/budget.service.js';
import { modelService } from '../services/model.service.js';
import { HttpError } from '../utils/http-error.util.js';

/** LiteLLM-Zeiträume, z.B. 30s, 12h, 7d, 1mo */
const duration = z
  .string()
  .trim()
  .regex(/^\d+(s|m|h|d|w|mo)$/, 'Ungültiger Zeitraum (Beispiele: 1d, 7d, 30d, 1mo)')
  .nullable();

export const updateBudgetSchema = z.object({
  maxBudget: z.number().nonnegative('Budget darf nicht negativ sein').nullable(),
  budgetDuration: duration,
  modelBudgets: z
    .array(
      z.object({
        model: z.string().trim().min(1, 'Modell fehlt'),
        maxBudget: z.number().nonnegative().nullable(),
        budgetDuration: duration,
      }),
    )
    .default([])
    .refine((list) => new Set(list.map((m) => m.model)).size === list.length, 'Jedes Modell darf nur einmal vorkommen'),
});

const TYPES: BudgetTargetType[] = ['team', 'user', 'key'];

export const budgetController = {
  async list(_req: Request, res: Response) {
    const [budgets, models] = await Promise.all([
      budgetService.listAll(),
      modelService.names().catch(() => [] as string[]),
    ]);
    res.json({ ...budgets, availableModels: models });
  },

  async update(req: Request, res: Response) {
    const type = req.params.type as BudgetTargetType;
    if (!TYPES.includes(type)) throw HttpError.badRequest('Unbekannter Typ');
    await budgetService.update(type, String(req.params.id), req.body as z.infer<typeof updateBudgetSchema>);
    res.status(204).end();
  },
};
