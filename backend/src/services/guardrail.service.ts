import { litellm } from './litellm.service.js';
import { entityService, keyDisplayName, teamDisplayName } from './entity.service.js';
import { HttpError } from '../utils/http-error.util.js';
import type { LiteLLMGuardrail, LiteLLMKey, LiteLLMTeam } from '../types/litellm.types.js';

export type GuardrailTargetType = 'team' | 'key';

export interface GuardrailTarget {
  type: GuardrailTargetType;
  id: string;
  name: string;
  subtitle: string | null;
  guardrails: string[];
}

export interface GuardrailView {
  id: string;
  name: string;
  provider: string | null;
  mode: string[];
  defaultOn: boolean;
  location: string | null;
  description: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  assignedTeams: number;
  assignedKeys: number;
}

function readGuardrailList(source: { metadata?: Record<string, unknown> | null } & Record<string, unknown>): string[] {
  const fromMeta = source.metadata?.guardrails;
  const direct = source.guardrails;
  const list = Array.isArray(fromMeta) ? fromMeta : Array.isArray(direct) ? direct : [];
  return list.filter((g): g is string => typeof g === 'string');
}

function normalizeMode(mode: unknown): string[] {
  if (!mode) return [];
  if (typeof mode === 'string') return [mode];
  if (Array.isArray(mode)) return mode.map(String);
  if (typeof mode === 'object') {
    // Neuere LiteLLM-Versionen erlauben { tags: {...}, default: "pre_call" }
    const m = mode as Record<string, unknown>;
    return typeof m.default === 'string' ? [m.default] : Object.keys(m);
  }
  return [String(mode)];
}

function teamTarget(t: LiteLLMTeam): GuardrailTarget {
  return {
    type: 'team',
    id: t.team_id,
    name: teamDisplayName(t),
    subtitle: t.team_alias ? t.team_id : null,
    guardrails: readGuardrailList(t as unknown as Record<string, unknown>),
  };
}

function keyTarget(k: LiteLLMKey, teamNames: Map<string, string>): GuardrailTarget {
  return {
    type: 'key',
    id: k.token ?? '',
    name: keyDisplayName(k),
    subtitle: k.team_id ? `Team: ${teamNames.get(k.team_id) ?? k.team_id}` : k.user_id ? `User: ${k.user_id}` : null,
    guardrails: readGuardrailList(k as unknown as Record<string, unknown>),
  };
}

export const guardrailService = {
  async listRaw(): Promise<LiteLLMGuardrail[]> {
    const res = await litellm.getFirst<{ guardrails?: LiteLLMGuardrail[] }>(['/v2/guardrails/list', '/guardrails/list']);
    return res.guardrails ?? [];
  },

  async overview(): Promise<{ guardrails: GuardrailView[]; targets: GuardrailTarget[]; warnings: string[] }> {
    const warnings: string[] = [];
    const [raw, teams, keys] = await Promise.all([
      this.listRaw(),
      entityService.listTeams().catch((e: unknown) => {
        warnings.push(`Teams konnten nicht geladen werden: ${e instanceof Error ? e.message : e}`);
        return [] as LiteLLMTeam[];
      }),
      entityService.listKeys().catch((e: unknown) => {
        warnings.push(`Keys konnten nicht geladen werden: ${e instanceof Error ? e.message : e}`);
        return [] as LiteLLMKey[];
      }),
    ]);

    const teamNames = new Map(teams.map((t) => [t.team_id, teamDisplayName(t)]));
    const targets = [
      ...teams.map(teamTarget),
      ...keys.filter((k) => k.token).map((k) => keyTarget(k, teamNames)),
    ];

    const guardrails: GuardrailView[] = raw.map((g) => {
      const info = g.guardrail_info ?? {};
      const assigned = targets.filter((t) => t.guardrails.includes(g.guardrail_name));
      return {
        id: g.guardrail_id ?? g.guardrail_name,
        name: g.guardrail_name,
        provider: (g.litellm_params?.guardrail as string | undefined) ?? null,
        mode: normalizeMode(g.litellm_params?.mode),
        defaultOn: Boolean(g.litellm_params?.default_on),
        location: g.guardrail_definition_location ?? null,
        description: typeof info.description === 'string' ? info.description : null,
        createdAt: g.created_at ?? null,
        updatedAt: g.updated_at ?? null,
        assignedTeams: assigned.filter((t) => t.type === 'team').length,
        assignedKeys: assigned.filter((t) => t.type === 'key').length,
      };
    });

    return { guardrails, targets, warnings };
  },

  /** Setzt die vollständige Guardrail-Liste eines Teams oder Keys (Zuweisen/Entfernen). */
  async setAssignments(type: GuardrailTargetType, id: string, guardrailNames: string[]): Promise<void> {
    const known = new Set((await this.listRaw()).map((g) => g.guardrail_name));
    const unknown = guardrailNames.filter((n) => !known.has(n));
    if (unknown.length) {
      throw HttpError.badRequest(`Unbekannte Guardrails: ${unknown.join(', ')}`);
    }
    const guardrails = [...new Set(guardrailNames)];

    if (type === 'team') {
      await litellm.post('/team/update', { team_id: id, guardrails });
    } else {
      await litellm.post('/key/update', { key: id, guardrails });
    }
    entityService.invalidate();
  },

  /** Weist ein Guardrail einer Menge von Zielen zu bzw. entfernt es. */
  async toggle(guardrailName: string, type: GuardrailTargetType, id: string, assigned: boolean): Promise<void> {
    const { targets } = await this.overview();
    const target = targets.find((t) => t.type === type && t.id === id);
    if (!target) throw HttpError.notFound('Ziel nicht gefunden');
    const next = assigned
      ? [...new Set([...target.guardrails, guardrailName])]
      : target.guardrails.filter((g) => g !== guardrailName);
    await this.setAssignments(type, id, next);
  },
};
