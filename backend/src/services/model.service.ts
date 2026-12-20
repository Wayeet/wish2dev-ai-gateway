import { litellm } from './litellm.service.js';
import { defaultRange, usageService, type BreakdownItem } from './usage.service.js';
import { TtlCache } from '../utils/ttl-cache.util.js';
import type { LiteLLMModelInfoEntry } from '../types/litellm.types.js';

export interface ModelView {
  id: string;
  name: string;
  model: string | null;
  provider: string | null;
  mode: string | null;
  /** Kosten in USD pro 1 Mio. Tokens */
  inputCostPerMTok: number | null;
  outputCostPerMTok: number | null;
  cacheReadCostPerMTok: number | null;
  cacheWriteCostPerMTok: number | null;
  /** Sonstige Preisangaben, z.B. pro Bild/Sekunde/Zeichen */
  otherCosts: { label: string; value: number }[];
  customPricing: boolean;
  maxInputTokens: number | null;
  maxOutputTokens: number | null;
  tpm: number | null;
  rpm: number | null;
  capabilities: string[];
  source: 'db' | 'config';
  usage30d: { spend: number; requests: number; tokens: number; failedRequests: number } | null;
}

const num = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return null;
};
const perMillion = (v: unknown) => {
  const n = num(v);
  return n === null ? null : n * 1_000_000;
};

const CAPABILITIES: Record<string, string> = {
  supports_vision: 'Vision',
  supports_function_calling: 'Function Calling',
  supports_parallel_function_calling: 'Parallele Tools',
  supports_reasoning: 'Reasoning',
  supports_prompt_caching: 'Prompt Caching',
  supports_response_schema: 'Structured Output',
  supports_audio_input: 'Audio-Eingabe',
  supports_audio_output: 'Audio-Ausgabe',
  supports_pdf_input: 'PDF-Eingabe',
  supports_web_search: 'Websuche',
  supports_computer_use: 'Computer Use',
  supports_system_messages: 'System Prompts',
  supports_tool_choice: 'Tool Choice',
};

const OTHER_COSTS: Record<string, string> = {
  input_cost_per_image: 'pro Bild (Input)',
  output_cost_per_image: 'pro Bild (Output)',
  input_cost_per_second: 'pro Sekunde (Input)',
  output_cost_per_second: 'pro Sekunde (Output)',
  input_cost_per_character: 'pro Zeichen (Input)',
  output_cost_per_character: 'pro Zeichen (Output)',
  input_cost_per_audio_token: 'pro Audio-Token (Input)',
  input_cost_per_query: 'pro Anfrage',
  input_cost_per_pixel: 'pro Pixel',
};

const cache = new TtlCache<LiteLLMModelInfoEntry[]>(60_000);

function toView(entry: LiteLLMModelInfoEntry, usageByName: Map<string, BreakdownItem>): ModelView {
  const info = entry.model_info ?? {};
  const params = entry.litellm_params ?? {};
  // Kosten aus litellm_params (benutzerdefiniert) haben Vorrang vor model_info.
  const cost = (key: string) => params[key] ?? info[key];
  const customPricing = ['input_cost_per_token', 'output_cost_per_token'].some((k) => params[k] !== undefined);

  const otherCosts = Object.entries(OTHER_COSTS)
    .map(([key, label]) => ({ label, value: num(cost(key)) }))
    .filter((c): c is { label: string; value: number } => c.value !== null && c.value > 0);

  const usage = usageByName.get(entry.model_name);
  const id = (typeof info.id === 'string' && info.id) || `${entry.model_name}:${String(params.model ?? '')}`;

  return {
    id,
    name: entry.model_name,
    model: typeof params.model === 'string' ? params.model : null,
    provider:
      (typeof info.litellm_provider === 'string' && info.litellm_provider) ||
      (typeof params.custom_llm_provider === 'string' && params.custom_llm_provider) ||
      (typeof params.model === 'string' && params.model.includes('/') ? params.model.split('/')[0] : null),
    mode: typeof info.mode === 'string' ? info.mode : null,
    inputCostPerMTok: perMillion(cost('input_cost_per_token')),
    outputCostPerMTok: perMillion(cost('output_cost_per_token')),
    cacheReadCostPerMTok: perMillion(cost('cache_read_input_token_cost')),
    cacheWriteCostPerMTok: perMillion(cost('cache_creation_input_token_cost')),
    otherCosts,
    customPricing,
    maxInputTokens: num(info.max_input_tokens) ?? num(info.max_tokens),
    maxOutputTokens: num(info.max_output_tokens),
    tpm: num(params.tpm) ?? num(info.tpm),
    rpm: num(params.rpm) ?? num(info.rpm),
    capabilities: Object.entries(CAPABILITIES)
      .filter(([key]) => info[key] === true)
      .map(([, label]) => label),
    source: info.db_model === true ? 'db' : 'config',
    usage30d: usage
      ? {
          spend: usage.spend,
          requests: usage.requests,
          tokens: usage.totalTokens,
          failedRequests: usage.failedRequests,
        }
      : null,
  };
}

export const modelService = {
  async listRaw(): Promise<LiteLLMModelInfoEntry[]> {
    const hit = cache.get('models');
    if (hit) return hit;
    const res = await litellm.getFirst<{ data?: LiteLLMModelInfoEntry[] }>(['/model/info', '/v1/model/info']);
    const data = res.data ?? [];
    cache.set('models', data);
    return data;
  },

  async list(): Promise<{ models: ModelView[]; usageRange: { start: string; end: string } | null; warnings: string[] }> {
    const warnings: string[] = [];
    const range = defaultRange(30);
    const [raw, usage] = await Promise.all([
      this.listRaw(),
      usageService.getReport(range.start, range.end).catch((e: unknown) => {
        warnings.push(`Nutzungsdaten nicht verfügbar: ${e instanceof Error ? e.message : e}`);
        return null;
      }),
    ]);

    const usageByName = new Map<string, BreakdownItem>();
    for (const item of usage?.breakdowns.modelGroups ?? []) usageByName.set(item.id, item);
    // Fallback auf das zugrundeliegende Modell, falls keine Modellgruppen gemeldet werden.
    for (const item of usage?.breakdowns.models ?? []) if (!usageByName.has(item.id)) usageByName.set(item.id, item);

    const models = raw.map((entry) => toView(entry, usageByName)).sort((a, b) => a.name.localeCompare(b.name));
    return { models, usageRange: usage ? range : null, warnings };
  },

  /** Eindeutige öffentliche Modellnamen (für Modell-Budgets). */
  async names(): Promise<string[]> {
    const raw = await this.listRaw();
    return [...new Set(raw.map((m) => m.model_name))].sort();
  },
};
