import type { Request, Response } from 'express';
import { usageService } from '../services/usage.service.js';
import { parseDateRange } from '../utils/date-range.util.js';

export const usageController = {
  /** Vollständiger Nutzungsbericht inkl. aller Aufschlüsselungen. */
  async report(req: Request, res: Response) {
    const { start, end } = parseDateRange(req.query);
    const model = typeof req.query.model === 'string' && req.query.model ? req.query.model : undefined;
    const [report, comparison] = await Promise.all([
      usageService.getReport(start, end, { model }),
      model ? Promise.resolve(null) : usageService.getComparison(start, end),
    ]);
    res.json({ ...report, previousTotals: comparison?.previousTotals ?? null });
  },
};
