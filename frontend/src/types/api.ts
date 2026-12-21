// Typen der Dashboard-API (siehe backend/src/services)

export type Permission =
  | 'dashboard.view'
  | 'usage.view'
  | 'spending.view'
  | 'spending.edit'
  | 'guardrails.view'
  | 'guardrails.edit'
  | 'models.view';

export type Role = 'admin' | 'user';

export interface DashboardUser {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  role: Role;
  permissions: Permission[];
  effectivePermissions: Permission[];
  canManageBranding: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface PermissionInfo {
  key: Permission;
  label: string;
  description: string;
  group: string;
}

export interface Branding {
  companyName: string;
  appName: string;
  tagline: string;
  logo: {
    light: string | null;
    dark: string | null;
    /** Dunkler Modus: helles Logo farbinvertiert statt `dark` verwenden. */
    darkInvert: boolean;
    icon: string | null;
    iconDark: string | null;
    /** Dunkler Modus: Icon farbinvertiert statt `iconDark` verwenden. */
    iconDarkInvert: boolean;
  };
  favicon: string | null;
  colors: {
    primary: string;
    primaryForeground: string;
    accent: string;
    success: string;
    warning: string;
    danger: string;
    chart: string[];
    chartDark: string[];
  };
  theme: { defaultMode: 'light' | 'dark' | 'system'; radius: string; fontFamily: string };
  locale: string;
  currency: string;
  login: { headline: string; subline: string };
  footer: { text: string; links: { label: string; url: string }[] };
}

export interface Metrics {
  spend: number;
  requests: number;
  successfulRequests: number;
  failedRequests: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
  cachingSavings: number;
  totalResponseTimeMs: number;
  timedRequests: number;
}

export interface BreakdownItem extends Metrics {
  id: string;
  label: string;
  meta?: Record<string, unknown>;
}

export interface DailyPoint extends Metrics {
  date: string;
  byModel: Record<string, number>;
}

export type BreakdownKey =
  | 'models'
  | 'modelGroups'
  | 'providers'
  | 'apiKeys'
  | 'endpoints'
  | 'mcpServers'
  | 'teams'
  | 'users';

export interface UsageReport {
  range: { start: string; end: string };
  totals: Metrics;
  previousTotals: Metrics | null;
  daily: DailyPoint[];
  breakdowns: Record<BreakdownKey, BreakdownItem[]>;
  warnings: string[];
}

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

export interface BudgetsResponse {
  teams: BudgetEntity[];
  users: BudgetEntity[];
  keys: BudgetEntity[];
  availableModels: string[];
  warnings: string[];
}

export interface DashboardOverview {
  range: { start: string; end: string };
  totals: Metrics;
  previousTotals: Metrics | null;
  daily: DailyPoint[];
  top: { models: BreakdownItem[]; providers: BreakdownItem[]; apiKeys: BreakdownItem[]; teams: BreakdownItem[] };
  counts: {
    models: number | null;
    deployments: number | null;
    guardrails: number | null;
    teams: number | null;
    users: number | null;
    keys: number | null;
    budgets: number;
  };
  budgetAlerts: BudgetEntity[];
  warnings: string[];
}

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

export interface GuardrailsResponse {
  guardrails: GuardrailView[];
  targets: GuardrailTarget[];
  warnings: string[];
}

export interface ModelView {
  id: string;
  name: string;
  model: string | null;
  provider: string | null;
  mode: string | null;
  inputCostPerMTok: number | null;
  outputCostPerMTok: number | null;
  cacheReadCostPerMTok: number | null;
  cacheWriteCostPerMTok: number | null;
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

export interface ModelsResponse {
  models: ModelView[];
  usageRange: { start: string; end: string } | null;
  warnings: string[];
}
