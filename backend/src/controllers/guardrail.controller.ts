import type { Request, Response } from 'express';
import { z } from 'zod';
import { guardrailService } from '../services/guardrail.service.js';

export const toggleGuardrailSchema = z.object({
  guardrailName: z.string().min(1),
  targetType: z.enum(['team', 'key']),
  targetId: z.string().min(1),
  assigned: z.boolean(),
});

export const setAssignmentsSchema = z.object({
  targetType: z.enum(['team', 'key']),
  targetId: z.string().min(1),
  guardrails: z.array(z.string().min(1)),
});

export const guardrailController = {
  async overview(_req: Request, res: Response) {
    res.json(await guardrailService.overview());
  },

  async toggle(req: Request, res: Response) {
    const { guardrailName, targetType, targetId, assigned } = req.body as z.infer<typeof toggleGuardrailSchema>;
    await guardrailService.toggle(guardrailName, targetType, targetId, assigned);
    res.status(204).end();
  },

  async setAssignments(req: Request, res: Response) {
    const { targetType, targetId, guardrails } = req.body as z.infer<typeof setAssignmentsSchema>;
    await guardrailService.setAssignments(targetType, targetId, guardrails);
    res.status(204).end();
  },
};
