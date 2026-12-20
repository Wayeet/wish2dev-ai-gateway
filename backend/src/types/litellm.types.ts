/**
 * Ausschnitt der LiteLLM-Admin-API-Typen, die das Dashboard verwendet.
 * Alle Felder sind bewusst optional gehalten, da sich die Antworten zwischen
 * LiteLLM-Versionen unterscheiden.
 */

export interface SpendMetrics {
  spend?: number;
  prompt_tokens?: number;
  completion_tokens?: number;
  cache_read_input_tokens?: number;
  cache_creation_input_tokens?: number;
  total_tokens?: number;
  successful_requests?: number;
  failed_requests?: number;
  api_requests?: number;
  total_response_time_ms?: number;
  timed_requests?: number;
  prompt_caching_savings_spend?: number;
  guardrail_spend?: number;
}

export interface MetricWithMetadata {
  metrics: SpendMetrics;
  metadata?: Record<string, unknown>;
}

export interface BreakdownMetrics {
  models?: Record<string, MetricWithMetadata>;
  model_groups?: Record<string, MetricWithMetadata>;
  providers?: Record<string, MetricWithMetadata>;
  endpoints?: Record<string, MetricWithMetadata>;
  api_keys?: Record<string, MetricWithMetadata>;
  mcp_servers?: Record<string, MetricWithMetadata>;
  entities?: Record<string, MetricWithMetadata>;
  teams?: Record<string, MetricWithMetadata>;
}

export interface DailySpendData {
  date: string;
  metrics: SpendMetrics;
  breakdown?: BreakdownMetrics;
}

export interface DailyActivityResponse {
  results: DailySpendData[];
  metadata?: {
    page?: number;
    total_pages?: number;
    has_more?: boolean;
    [key: string]: unknown;
  };
}

export interface LiteLLMTeam {
  team_id: string;
  team_alias?: string | null;
  spend?: number | null;
  max_budget?: number | null;
  soft_budget?: number | null;
  budget_duration?: string | null;
  budget_reset_at?: string | null;
  models?: string[];
  model_max_budget?: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
  blocked?: boolean;
  members_with_roles?: unknown[];
  tpm_limit?: number | null;
  rpm_limit?: number | null;
  litellm_budget_table?: { max_budget?: number | null; budget_duration?: string | null } | null;
}

export interface LiteLLMUser {
  user_id: string;
  user_alias?: string | null;
  user_email?: string | null;
  user_role?: string | null;
  spend?: number | null;
  max_budget?: number | null;
  budget_duration?: string | null;
  budget_reset_at?: string | null;
  model_max_budget?: Record<string, unknown> | null;
  models?: string[];
  teams?: string[];
  key_count?: number;
  metadata?: Record<string, unknown> | null;
}

export interface LiteLLMKey {
  token?: string;
  key_name?: string | null;
  key_alias?: string | null;
  spend?: number | null;
  max_budget?: number | null;
  budget_duration?: string | null;
  budget_reset_at?: string | null;
  model_max_budget?: Record<string, unknown> | null;
  models?: string[];
  team_id?: string | null;
  user_id?: string | null;
  metadata?: Record<string, unknown> | null;
  blocked?: boolean | null;
  expires?: string | null;
  created_at?: string | null;
  last_active?: string | null;
}

export interface LiteLLMGuardrail {
  guardrail_id?: string | null;
  guardrail_name: string;
  litellm_params?: {
    guardrail?: string;
    mode?: string | string[] | Record<string, unknown>;
    default_on?: boolean;
    [key: string]: unknown;
  } | null;
  guardrail_info?: Record<string, unknown> | null;
  guardrail_definition_location?: string;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface LiteLLMModelInfoEntry {
  model_name: string;
  litellm_params?: Record<string, unknown>;
  model_info?: Record<string, unknown>;
}
