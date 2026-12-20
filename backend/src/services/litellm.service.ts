import { env } from '../config/env.config.js';
import { HttpError } from '../utils/http-error.util.js';

type QueryValue = string | number | boolean | undefined | null;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Record<string, QueryValue>;
  body?: unknown;
}

export class LiteLLMError extends HttpError {
  constructor(
    public readonly upstreamStatus: number,
    message: string,
    details?: unknown,
  ) {
    super(upstreamStatus === 401 || upstreamStatus === 403 ? 502 : upstreamStatus >= 500 ? 502 : upstreamStatus, message, details);
  }
}

/** Entfernt den Produktnamen des Backends aus Texten, die an den Browser gehen. */
function sanitize(text: string): string {
  return text.replace(/lite[\s_-]?llm/gi, 'Inference Backend');
}

function extractErrorMessage(payload: unknown): string | undefined {
  if (!payload || typeof payload !== 'object') return typeof payload === 'string' ? payload : undefined;
  const p = payload as Record<string, unknown>;
  const candidate = p.error ?? p.detail ?? p.message;
  if (typeof candidate === 'string') return candidate;
  if (candidate && typeof candidate === 'object') {
    const c = candidate as Record<string, unknown>;
    if (typeof c.message === 'string') return c.message;
    if (typeof c.error === 'string') return c.error;
    return JSON.stringify(candidate);
  }
  return undefined;
}

/**
 * Dünner HTTP-Client für die LiteLLM-Admin-API.
 * Der API-Key verlässt niemals das Backend.
 */
export async function litellmRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const url = new URL(env.LITELLM_BASE_URL + path);
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${env.LITELLM_API_KEY}`,
        Accept: 'application/json',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: AbortSignal.timeout(env.LITELLM_TIMEOUT_MS),
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new LiteLLMError(503, `Das Inference Backend ist nicht erreichbar (${sanitize(reason)})`);
  }

  const text = await response.text();
  let payload: unknown = undefined;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    const message = sanitize(extractErrorMessage(payload) ?? response.statusText);
    // Einige Funktionen (Guardrails pro Team/Key, Modell-Budgets) setzen LiteLLM Enterprise voraus.
    if (/enterprise license|premium user|not_premium_user/i.test(message)) {
      throw new LiteLLMError(
        400,
        'Diese Funktion erfordert eine Enterprise-Lizenz des Inference Backends.',
        message,
      );
    }
    if (response.status === 401 || response.status === 403) {
      throw new LiteLLMError(response.status, `Das Inference Backend hat den API-Key abgelehnt: ${message}`);
    }
    throw new LiteLLMError(response.status, `Fehler des Inference Backends (${response.status}): ${message}`);
  }

  return payload as T;
}

export const litellm = {
  get: <T>(path: string, query?: RequestOptions['query']) => litellmRequest<T>(path, { query }),
  post: <T>(path: string, body: unknown) => litellmRequest<T>(path, { method: 'POST', body }),

  /** Liefert die erste erfolgreiche Antwort aus mehreren Endpunkten (für Versionsunterschiede). */
  async getFirst<T>(paths: string[], query?: RequestOptions['query']): Promise<T> {
    let lastError: unknown;
    for (const path of paths) {
      try {
        return await litellmRequest<T>(path, { query });
      } catch (error) {
        lastError = error;
        if (error instanceof LiteLLMError && ![404, 405].includes(error.upstreamStatus)) throw error;
      }
    }
    throw lastError;
  },
};
