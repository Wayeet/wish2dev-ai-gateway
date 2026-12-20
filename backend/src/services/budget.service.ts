import { litellm } from './litellm.service.js';
import { entityService, keyDisplayName, teamDisplayName, userDisplayName } from './entity.service.js';
import { usageService } from './usage.service.js';
import { HttpError } from '../utils/http-error.util.js';
import type { LiteLLMKey, LiteLLMTeam, LiteLLMUser } from '../types/litellm.types.js';

export type BudgetTargetType = 'team' | 'user' | 'key';

export interface ModelBudget {
  model: string;
  maxBudget: number | null;
  budgetDuration: string | null;
}

export interface BudgetEntity {
  type: BudgetTargetType;
  id: string;
  name: string;
  subtitle: string | null;
  spend: number;
  maxBudget: number | null;
  budgetDuration: string | null;
  budgetResetAt: string | null;
  utilization: number | null;
  modelBudgets: ModelBudget[];
  allowedModels: string[];
  blocked: boolean;
}

export interface BudgetUpdateInput {
  maxBudget: number | null;
  budgetDuration: string | null;
  modelBudgets: ModelBudget[];
}

/** LiteLLM speichert Modell-Budgets je nach Version in unterschiedlichen Formaten. */
function parseModelBudgets(raw: Record<string, unknown> | null | undefined): ModelBudget[] {
  if (!raw || typeof raw !== 'object') return [];
  return Object.entries(raw).map(([model, value]) => {
    if (typeof value === 'number') return { model, maxBudget: value, budgetDuration: null };
    const v = (value ?? {}) as Record<string, unknown>;
    const max = v.max_budget ?? v.budget_limit;
    const duration = v.budget_duration ?? v.time_period;
    return {
      model,
      maxBudget: typeof max === 'number' ? max : max != null ? Number(max) : null,
      budgetDuration: typeof duration === 'string' ? duration : null,
    };
  });
}

function utilization(spend: number, max: number | null): number | null {
  if (max === null || max === undefined) return null;
  if (max <= 0) return spend > 0 ? 1 : 0;
  return spend / max;
}

function fromTeam(t: LiteLLMTeam): BudgetEntity {
  const spend = t.spend ?? 0;
  const maxBudget = t.max_budget ?? t.litellm_budget_table?.max_budget ?? null;
  return {
    type: 'team',
    id: t.team_id,
    name: teamDisplayName(t),
    subtitle: t.team_alias ? t.team_id : null,
    spend,
    maxBudget,
    budgetDuration: t.budget_duration ?? t.litellm_budget_table?.budget_duration ?? null,
    budgetResetAt: t.budget_reset_at ?? null,
    utilization: utilization(spend, maxBudget),
    modelBudgets: parseModelBudgets(t.model_max_budget),
    allowedModels: t.models ?? [],
    blocked: Boolean(t.blocked),
  };
}

function fromUser(u: LiteLLMUser): BudgetEntity {
  const spend = u.spend ?? 0;
  const maxBudget = u.max_budget ?? null;
  return {
    type: 'user',
    id: u.user_id,
    name: userDisplayName(u),
    subtitle: u.user_role ?? null,
    spend,
    maxBudget,
    budgetDuration: u.budget_duration ?? null,
    budgetResetAt: u.budget_reset_at ?? null,
    utilization: utilization(spend, maxBudget),
    modelBudgets: parseModelBudgets(u.model_max_budget),
    allowedModels: u.models ?? [],
    blocked: false,
  };
}

function fromKey(k: LiteLLMKey, teamNames: Map<string, string>): BudgetEntity {
  const spend = k.spend ?? 0;
  const maxBudget = k.max_budget ?? null;
  const owner = [k.team_id ? `Team: ${teamNames.get(k.team_id) ?? k.team_id}` : null, k.user_id ? `User: ${k.user_id}` : null]
    .filter(Boolean)
    .join(' · ');
  return {
    type: 'key',
    id: k.token ?? '',
    name: keyDisplayName(k),
    subtitle: owner || null,
    spend,
    maxBudget,
    budgetDuration: k.budget_duration ?? null,
    budgetResetAt: k.budget_reset_at ?? null,
    utilization: utilization(spend, maxBudget),
    modelBudgets: parseModelBudgets(k.model_max_budget),
    allowedModels: k.models ?? [],
    blocked: Boolean(k.blocked),
  };
}

export const budgetService = {
  async listAll(): Promise<{ teams: BudgetEntity[]; users: BudgetEntity[]; keys: BudgetEntity[]; warnings: string[] }> {
    const warnings: string[] = [];
    const safe = async <T>(label: string, p: Promise<T[]>): Promise<T[]> => {
      try {
        return await p;
      } catch (error) {
        warnings.push(`${label} konnten nicht geladen werden: ${error instanceof Error ? error.message : error}`);
        return [];
      }
    };
    const [teams, users, keys] = await Promise.all([
      safe('Teams', entityService.listTeams()),
      safe('User', entityService.listUsers()),
      safe('Keys', entityService.listKeys()),
    ]);
    const teamNames = new Map(teams.map((t) => [t.team_id, teamDisplayName(t)]));
    const bySpend = (a: BudgetEntity, b: BudgetEntity) => b.spend - a.spend;
    return {
      teams: teams.map(fromTeam).sort(bySpend),
      users: users.map(fromUser).sort(bySpend),
      keys: keys.filter((k) => k.token).map((k) => fromKey(k, teamNames)).sort(bySpend),
      warnings,
    };
  },

  async update(type: BudgetTargetType, id: string, input: BudgetUpdateInput): Promise<void> {
    const modelMaxBudget = Object.fromEntries(
      input.modelBudgets
        .filter((mb) => mb.model && mb.maxBudget !== null)
        // Das Format budget_limit/time_period wird von allen LiteLLM-Versionen akzeptiert.
        .map((mb) => [mb.model, { budget_limit: mb.maxBudget, time_period: mb.budgetDuration ?? undefined }]),
    );

    const common = {
      max_budget: input.maxBudget,
      budget_duration: input.budgetDuration,
      model_max_budget: modelMaxBudget,
    };

    switch (type) {
      case 'team':
        await litellm.post('/team/update', { team_id: id, ...common });
        break;
      case 'user':
        await litellm.post('/user/update', { user_id: id, ...common });
        break;
      case 'key':
        await litellm.post('/key/update', { key: id, ...common });
        break;
      default:
        throw HttpError.badRequest('Unbekannter Budget-Typ');
    }
    entityService.invalidate();
    usageService.clearCache();
  },
};
