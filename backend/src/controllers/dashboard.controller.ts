import type { Request, Response } from 'express';
import type { Permission } from '../config/permissions.config.js';
import { budgetService, type BudgetEntity } from '../services/budget.service.js';
import { guardrailService } from '../services/guardrail.service.js';
import { modelService } from '../services/model.service.js';
import { usageService } from '../services/usage.service.js';
import { parseDateRange } from '../utils/date-range.util.js';

const TOP_N = 6;

function errorText(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

export const dashboardController = {
  /** Kompakte Übersicht für die Startseite. */
  async overview(req: Request, res: Response) {
    const { start, end } = parseDateRange(req.query);
    const user = req.user!;
    const can = (p: Permission) =>
      user.role === 'admin' || user.effectivePermissions.includes(p);
    const warnings: string[] = [];

    const [comparison, models, guardrails, budgets] = await Promise.all([
      usageService.getComparison(start, end),
      modelService.listRaw().catch((e: unknown) => {
        warnings.push(`Modelle: ${errorText(e)}`);
        return null;
      }),
      guardrailService.listRaw().catch((e: unknown) => {
        warnings.push(`Guardrails: ${errorText(e)}`);
        return null;
      }),
      budgetService.listAll().catch((e: unknown) => {
        warnings.push(`Budgets: ${errorText(e)}`);
        return null;
      }),
    ]);

    const { current, previousTotals } = comparison;
    const all: BudgetEntity[] = budgets ? [...budgets.teams, ...budgets.users, ...budgets.keys] : [];
    const withBudget = all.filter((b) => b.maxBudget !== null);

    res.json({
      range: current.range,
      totals: current.totals,
      previousTotals,
      daily: current.daily,
      top: {
        models: current.breakdowns.modelGroups.length
          ? current.breakdowns.modelGroups.slice(0, TOP_N)
          : current.breakdowns.models.slice(0, TOP_N),
        providers: current.breakdowns.providers.slice(0, TOP_N),
        apiKeys: current.breakdowns.apiKeys.slice(0, TOP_N),
        teams: current.breakdowns.teams.slice(0, TOP_N),
      },
      counts: {
        models: models ? new Set(models.map((m) => m.model_name)).size : null,
        deployments: models?.length ?? null,
        guardrails: guardrails?.length ?? null,
        teams: budgets?.teams.length ?? null,
        users: budgets?.users.length ?? null,
        keys: budgets?.keys.length ?? null,
        budgets: withBudget.length,
      },
      budgetAlerts: can('spending.view')
        ? withBudget
            .filter((b) => (b.utilization ?? 0) >= 0.75)
            .sort((a, b) => (b.utilization ?? 0) - (a.utilization ?? 0))
            .slice(0, 8)
        : [],
      warnings: [...current.warnings, ...warnings, ...(budgets?.warnings ?? [])],
    });
  },
};
