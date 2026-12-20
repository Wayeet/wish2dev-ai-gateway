import { litellm } from './litellm.service.js';
import { TtlCache } from '../utils/ttl-cache.util.js';
import type { LiteLLMKey, LiteLLMTeam, LiteLLMUser } from '../types/litellm.types.js';

/**
 * Lädt Teams, User und Keys aus LiteLLM (inkl. Paginierung) mit kurzem Cache.
 * Wird von Spending, Guardrails und dem Dashboard gemeinsam genutzt.
 */
const cache = new TtlCache<unknown>(30_000);

async function cached<T>(key: string, loader: () => Promise<T>): Promise<T> {
  const hit = cache.get(key) as T | undefined;
  if (hit !== undefined) return hit;
  const value = await loader();
  cache.set(key, value);
  return value;
}

const MAX_PAGES = 100;

export const entityService = {
  async listTeams(): Promise<LiteLLMTeam[]> {
    return cached('teams', async () => {
      const res = await litellm.get<LiteLLMTeam[] | { teams?: LiteLLMTeam[]; data?: LiteLLMTeam[] }>('/team/list');
      if (Array.isArray(res)) return res;
      return res.teams ?? res.data ?? [];
    });
  },

  async listUsers(): Promise<LiteLLMUser[]> {
    return cached('users', async () => {
      const users: LiteLLMUser[] = [];
      for (let page = 1; page <= MAX_PAGES; page++) {
        const res = await litellm.get<{ users?: LiteLLMUser[]; total_pages?: number; total?: number }>(
          '/user/list',
          { page, page_size: 100 },
        );
        users.push(...(res.users ?? []));
        const totalPages = res.total_pages ?? (res.total ? Math.ceil(res.total / 100) : 1);
        if (page >= totalPages || !res.users?.length) break;
      }
      return users;
    });
  },

  async listKeys(): Promise<LiteLLMKey[]> {
    return cached('keys', async () => {
      const keys: LiteLLMKey[] = [];
      for (let page = 1; page <= MAX_PAGES; page++) {
        const res = await litellm.get<{ keys?: (LiteLLMKey | string)[]; total_pages?: number }>('/key/list', {
          page,
          size: 100,
          return_full_object: true,
        });
        for (const k of res.keys ?? []) if (typeof k === 'object' && k) keys.push(k);
        if (page >= (res.total_pages ?? 1) || !res.keys?.length) break;
      }
      return keys;
    });
  },

  /** Nach Änderungen aufrufen, damit die nächste Abfrage frische Daten liefert. */
  invalidate() {
    cache.clear();
  },
};

export function keyDisplayName(key: LiteLLMKey): string {
  return key.key_alias || key.key_name || (key.token ? `${key.token.slice(0, 10)}…` : 'Unbenannter Key');
}

export function teamDisplayName(team: LiteLLMTeam): string {
  return team.team_alias || team.team_id;
}

export function userDisplayName(user: LiteLLMUser): string {
  return user.user_email || user.user_alias || user.user_id;
}
